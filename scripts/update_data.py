#!/usr/bin/env python3
"""
Actualizador automático de sorteos históricos de Súper Astro (Sol y Luna)
desde enero de 2026 en adelante.

Fuente oficial: https://superastro.com.co/historico.php
Sin dependencias externas (solo biblioteca estándar de Python 3).
"""

import argparse
import concurrent.futures
import datetime as dt
import json
import math
import os
import re
import statistics
import urllib.parse
import urllib.request
from pathlib import Path

URL_HISTORICO = "https://superastro.com.co/historico.php"
HEADERS = {
    "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
    "Accept-Language": "es-CO,es;q=0.9,en;q=0.8",
}
START_DATE = dt.date(2026, 1, 1)
REPO_ROOT = Path(__file__).resolve().parent.parent
DATA_PATH = REPO_ROOT / "data" / "astro_stats.json"


def chi2_sf_df9(x: float) -> float:
    """Survival function P(Chi2_9 >= x) = Q(4.5, x/2) exact for df=9."""
    if x <= 0:
        return 1.0
    t = x / 2.0
    # Q(1/2, t) = erfc(sqrt(t))
    # Recurrence: Q(a+1, t) = Q(a, t) + t^a * exp(-t) / Gamma(a+1)
    q = math.erfc(math.sqrt(t))
    exp_neg_t = math.exp(-t)
    for k in range(4):  # a = 0.5, 1.5, 2.5, 3.5 -> reaches 4.5
        a = 0.5 + k
        q += (t ** a) * exp_neg_t / math.gamma(a + 1.0)
    return max(0.0, min(1.0, q))


def parse_tables(html: str):
    """Extract (sol_rows, luna_rows) from historico.php HTML."""
    tables = re.findall(r"<table.*?</table>", html, re.S | re.I)
    parsed = [[], []]
    for idx in range(min(2, len(tables))):
        rows = re.findall(r"<tr.*?</tr>", tables[idx], re.S | re.I)
        for r in rows[1:]:
            cells = [
                re.sub(r"<.*?>", "", c).strip()
                for c in re.findall(r"<t[hd].*?</t[hd]>", r, re.S | re.I)
            ]
            if len(cells) >= 4:
                fecha, numero, _signo, sorteo = cells[0], cells[1], cells[2], cells[3]
                if re.match(r"^\d{4}-\d{2}-\d{2}$", fecha) and re.match(r"^\d{4}$", numero):
                    parsed[idx].append({
                        "Fecha": fecha,
                        "Sorteo": sorteo,
                        "Numero": numero,
                    })
    return parsed[0], parsed[1]


def fetch_latest():
    """GET historico.php to retrieve the latest ~50 draws for Sol and Luna."""
    req = urllib.request.Request(URL_HISTORICO, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=20) as resp:
        html = resp.read().decode("utf-8", "ignore")
    return parse_tables(html)


def fetch_by_date(date_str: str):
    """POST historico.php with both fecha_sol and fecha_luna for a specific date."""
    payload = urllib.parse.urlencode({
        "fecha_sol": date_str,
        "fecha_luna": date_str,
    }).encode("utf-8")
    req = urllib.request.Request(URL_HISTORICO, data=payload, headers=HEADERS)
    for _attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=20) as resp:
                html = resp.read().decode("utf-8", "ignore")
            return parse_tables(html)
        except Exception:
            continue
    return [], []


def enrich_draw(raw: dict) -> dict:
    num = str(raw["Numero"]).zfill(4)
    digits = [int(c) for c in num]
    pares = sum(1 for d in digits if d % 2 == 0)
    bajos = sum(1 for d in digits if d <= 4)
    return {
        "Fecha": raw["Fecha"],
        "Sorteo": str(raw["Sorteo"]),
        "Numero": num,
        "C1": digits[0],
        "C2": digits[1],
        "C3": digits[2],
        "C4": digits[3],
        "Ult2": num[2:4],
        "Suma": sum(digits),
        "Paridad": f"{pares}P-{4 - pares}I",
        "Rango": f"{bajos}B-{4 - bajos}A",
    }


def compute_lottery_stats(nombre: str, draws_raw: list) -> dict:
    # Deduplicate by (Fecha, Sorteo) and sort newest first
    seen = {}
    for d in draws_raw:
        if d["Fecha"] >= START_DATE.isoformat():
            key = (d["Fecha"], str(d["Sorteo"]))
            seen[key] = enrich_draw(d)
    sorteos = sorted(seen.values(), key=lambda x: (x["Fecha"], int(x["Sorteo"]) if x["Sorteo"].isdigit() else 0), reverse=True)
    n = len(sorteos)
    if n == 0:
        raise ValueError(f"No hay sorteos disponibles para {nombre}")

    esperado = round(n / 10.0, 2)
    pos_descriptions = {
        "C1": "C1 (Miles)",
        "C2": "C2 (Centenas)",
        "C3": "C3 (Decenas)",
        "C4": "C4 (Unidades)",
    }

    frecuencia_atraso = []
    frecuencia_por_posicion = {}
    chi2_list = []
    chi2_normales = 0

    for pos in ["C1", "C2", "C3", "C4"]:
        pos_items = []
        chi2_stat = 0.0
        for digit in range(10):
            freq = sum(1 for s in sorteos if s[pos] == digit)
            pct = round((freq / n) * 100.0, 2)
            diff = round(freq - (n / 10.0), 2)
            # Atraso actual: index of first occurrence (0 = latest draw)
            atraso = n
            for idx, s in enumerate(sorteos):
                if s[pos] == digit:
                    atraso = idx
                    break
            item = {
                "Posicion": pos,
                "Digito": digit,
                "Frecuencia": freq,
                "Porcentaje": pct,
                "Esperado": esperado,
                "Porcentaje_Esperado": 10.0,
                "Diferencia": diff,
                "Atraso_Actual": atraso,
            }
            pos_items.append(item)
            frecuencia_atraso.append(item)
            chi2_stat += ((freq - (n / 10.0)) ** 2) / (n / 10.0)

        frecuencia_por_posicion[pos] = pos_items
        p_val = chi2_sf_df9(chi2_stat)
        is_normal = p_val >= 0.05
        if is_normal:
            chi2_normales += 1
        chi2_list.append({
            "Posicion": pos,
            "Descripcion": pos_descriptions[pos],
            "Chi2_Estadistico": round(chi2_stat, 4),
            "Grados_Libertad": 9,
            "P_Value": round(p_val, 4),
            "Interpretacion": "Normal" if is_normal else "Desviación significativa",
        })

    # Ult2 (00..99)
    ult2_list = []
    exp_ult2 = round(n / 100.0, 2)
    for i in range(100):
        term = f"{i:02d}"
        freq = sum(1 for s in sorteos if s["Ult2"] == term)
        atraso = n
        for idx, s in enumerate(sorteos):
            if s["Ult2"] == term:
                atraso = idx
                break
        ult2_list.append({
            "Terminacion": term,
            "Frecuencia": freq,
            "Porcentaje": round((freq / n) * 100.0, 2),
            "Esperado": exp_ult2,
            "Atraso_Actual": atraso,
        })
    ult2_list.sort(key=lambda x: (-x["Frecuencia"], x["Atraso_Actual"], x["Terminacion"]))

    # Suma stats & distribution
    sumas = [s["Suma"] for s in sorteos]
    suma_stats = {
        "min": min(sumas),
        "max": max(sumas),
        "promedio": round(statistics.mean(sumas), 2),
        "mediana": round(statistics.median(sumas), 2),
        "desv_est": round(statistics.stdev(sumas), 2) if n > 1 else 0.0,
        "teorico": 18.0,
    }
    suma_counts = {}
    for sm in sumas:
        suma_counts[sm] = suma_counts.get(sm, 0) + 1
    suma_dist = [
        {"Suma": sm, "Frecuencia": c, "Porcentaje": round((c / n) * 100.0, 2)}
        for sm, c in sorted(suma_counts.items())
    ]

    # Paridad & Rango
    par_order = ["4P-0I", "3P-1I", "2P-2I", "1P-3I", "0P-4I"]
    paridad_dist = []
    for p in par_order:
        c = sum(1 for s in sorteos if s["Paridad"] == p)
        paridad_dist.append({"Patron": p, "Frecuencia": c, "Porcentaje": round((c / n) * 100.0, 2)})

    ran_order = ["4B-0A", "3B-1A", "2B-2A", "1B-3A", "0B-4A"]
    rango_dist = []
    for r in ran_order:
        c = sum(1 for s in sorteos if s["Rango"] == r)
        rango_dist.append({"Patron": r, "Frecuencia": c, "Porcentaje": round((c / n) * 100.0, 2)})

    desv = 4 - chi2_normales
    chi2_resumen = (
        "4/4 normales (distribución uniforme)"
        if desv == 0
        else f"{chi2_normales}/4 normales ({desv} con desviación)"
    )

    kpis = {
        "nombre": nombre,
        "total_sorteos": n,
        "fecha_inicio": sorteos[-1]["Fecha"],
        "fecha_fin": sorteos[0]["Fecha"],
        "ultimo_sorteo": {
            "fecha": sorteos[0]["Fecha"],
            "sorteo": sorteos[0]["Sorteo"],
            "numero": sorteos[0]["Numero"],
        },
        "suma_promedio": suma_stats["promedio"],
        "suma_teorica": 18.0,
        "chi2_resumen": chi2_resumen,
        "chi2_normales": chi2_normales,
    }

    return {
        "kpis": kpis,
        "sorteos": sorteos,
        "frecuencia_atraso": frecuencia_atraso,
        "frecuencia_por_posicion": frecuencia_por_posicion,
        "chi2": chi2_list,
        "ult2": ult2_list,
        "suma_stats": suma_stats,
        "suma_dist": suma_dist,
        "paridad_dist": paridad_dist,
        "rango_dist": rango_dist,
    }


def compute_probabilistic_prediction(sorteos: list, label: str) -> dict:
    """
    Calcula las 3 combinaciones de 4 cifras con mayor puntaje probabilístico
    compuesto por posición (C1-C4):
      - 60% probabilidad empírica suavizada de Laplace: (freq + 1) / (N + 10)
      - 40% probabilidad acumulada geométrica por atraso: 1 - 0.9^(atraso + 1)
    """
    n = len(sorteos)
    pos_scores = []
    pos_meta = []

    for pos in ["C1", "C2", "C3", "C4"]:
        emp_probs = []
        gap_probs = []
        freqs = []
        gaps = []

        for digit in range(10):
            freq = sum(1 for s in sorteos if s[pos] == digit)
            atraso = n
            for idx, s in enumerate(sorteos):
                if s[pos] == digit:
                    atraso = idx
                    break
            emp_probs.append((freq + 1.0) / (n + 10.0))
            gap_probs.append(1.0 - (0.9 ** (atraso + 1)))
            freqs.append(freq)
            gaps.append(atraso)

        sum_emp = sum(emp_probs)
        sum_gap = sum(gap_probs)
        scores = [
            0.60 * (emp_probs[d] / sum_emp) + 0.40 * (gap_probs[d] / sum_gap)
            for d in range(10)
        ]
        pos_scores.append(scores)
        pos_meta.append((freqs, gaps))

    # Top 3 digits per position -> 81 candidate combinations, pick top 3 distinct
    top_digits_per_pos = [
        sorted(range(10), key=lambda d, sc=pos_scores[i], f=pos_meta[i][0], g=pos_meta[i][1]: (sc[d], f[d], g[d]), reverse=True)[:3]
        for i in range(4)
    ]

    candidates = []
    for d1 in top_digits_per_pos[0]:
        for d2 in top_digits_per_pos[1]:
            for d3 in top_digits_per_pos[2]:
                for d4 in top_digits_per_pos[3]:
                    ds = (d1, d2, d3, d4)
                    joint = pos_scores[0][d1] * pos_scores[1][d2] * pos_scores[2][d3] * pos_scores[3][d4]
                    candidates.append((joint, ds))
    candidates.sort(key=lambda x: x[0], reverse=True)

    pos_names = ["C1", "C2", "C3", "C4"]
    opciones = []
    for rank, (joint, ds) in enumerate(candidates[:3], start=1):
        opciones.append({
            "ranking": rank,
            "numero": "".join(str(d) for d in ds),
            "puntaje": round(joint * 10000.0, 2),
            "posiciones": [
                {
                    "posicion": pos_names[i],
                    "digito": ds[i],
                    "probabilidad_pct": round(pos_scores[i][ds[i]] * 100.0, 2),
                    "frecuencia": pos_meta[i][0][ds[i]],
                    "atraso": pos_meta[i][1][ds[i]],
                }
                for i in range(4)
            ],
        })

    return {
        "nombre": label,
        "total_sorteos": n,
        "numero": opciones[0]["numero"],
        "posiciones": opciones[0]["posiciones"],
        "opciones": opciones,
    }


def compute_seasonal_stats(sorteos: list) -> list:
    """Calcula números y terminaciones más frecuentes por temporadas de tiempo."""
    if not sorteos:
        return []

    max_date = dt.date.fromisoformat(sorteos[0]["Fecha"])
    d30 = (max_date - dt.timedelta(days=30)).isoformat()
    d90 = (max_date - dt.timedelta(days=90)).isoformat()

    seasons_def = [
        ("30d", "Últimos 30 días", lambda s: s["Fecha"] >= d30),
        ("90d", "Últimos 90 días", lambda s: s["Fecha"] >= d90),
        ("T1", "T1 2026 (Ene–Mar)", lambda s: "2026-01-01" <= s["Fecha"] <= "2026-03-31"),
        ("T2", "T2 2026 (Abr–Jun)", lambda s: "2026-04-01" <= s["Fecha"] <= "2026-06-30"),
        ("T3", "T3 2026 (Jul–Sep)", lambda s: "2026-07-01" <= s["Fecha"] <= "2026-09-30"),
        ("T4", "T4 2026 (Oct–Dic)", lambda s: "2026-10-01" <= s["Fecha"] <= "2026-12-31"),
    ]

    result = []
    for key, label, pred in seasons_def:
        subset = [s for s in sorteos if pred(s)]
        if not subset:
            continue

        num_counts = {}
        ult2_counts = {}
        for s in subset:
            num_counts[s["Numero"]] = num_counts.get(s["Numero"], 0) + 1
            ult2_counts[s["Ult2"]] = ult2_counts.get(s["Ult2"], 0) + 1

        numeros_top = sorted(num_counts.items(), key=lambda x: (-x[1], x[0]))[:5]
        terminaciones_top = sorted(ult2_counts.items(), key=lambda x: (-x[1], x[0]))[:5]

        digitos_top = []
        for pos in ["C1", "C2", "C3", "C4"]:
            best_d = max(range(10), key=lambda d: sum(1 for s in subset if s[pos] == d))
            best_f = sum(1 for s in subset if s[pos] == best_d)
            digitos_top.append({"posicion": pos, "digito": best_d, "frecuencia": best_f})

        result.append({
            "id": key,
            "nombre": label,
            "total_sorteos": len(subset),
            "numeros_top": [{"numero": k, "veces": v} for k, v in numeros_top],
            "terminaciones_top": [{"terminacion": k, "veces": v} for k, v in terminaciones_top],
            "digitos_top": digitos_top,
        })

    return result


def main():
    parser = argparse.ArgumentParser(description="Actualiza los sorteos de Súper Astro desde enero de 2026.")
    parser.add_argument("--backfill", action="store_true", help="Consulta fechas faltantes desde 2026-01-01.")
    parser.add_argument("--workers", type=int, default=10, help="Hilos concurrentes para backfill.")
    args = parser.parse_args()

    existing_sol = []
    existing_luna = []
    if DATA_PATH.exists():
        with open(DATA_PATH, "r", encoding="utf-8") as f:
            old = json.load(f)
        existing_sol = old.get("sol", {}).get("sorteos", [])
        existing_luna = old.get("luna", {}).get("sorteos", [])

    print("Consultando últimos sorteos en superastro.com.co...")
    latest_sol, latest_luna = fetch_latest()
    print(f"Obtenidos {len(latest_sol)} recientes de Sol y {len(latest_luna)} recientes de Luna.")

    all_sol = list(existing_sol) + list(latest_sol)
    all_luna = list(existing_luna) + list(latest_luna)

    sol_dates = {d["Fecha"] for d in all_sol}
    luna_dates = {d["Fecha"] for d in all_luna}

    today = dt.date.today()
    need_backfill = args.backfill or (
        (not sol_dates or min(sol_dates) > "2026-01-05")
        or (not luna_dates or min(luna_dates) > "2026-01-05")
    )

    if need_backfill:
        # Query all dates from 2026-01-01 up to today that are missing in either Sol or Luna
        missing_dates = []
        cur = START_DATE
        while cur <= today:
            ds = cur.isoformat()
            if ds not in sol_dates or ds not in luna_dates:
                missing_dates.append(ds)
            cur += dt.timedelta(days=1)

        if missing_dates:
            print(f"Realizando backfill de {len(missing_dates)} fechas desde {missing_dates[0]} hasta {missing_dates[-1]}...")
            with concurrent.futures.ThreadPoolExecutor(max_workers=args.workers) as ex:
                for s_rows, l_rows in ex.map(fetch_by_date, missing_dates):
                    all_sol.extend(s_rows)
                    all_luna.extend(l_rows)
            print("Backfill completado.")

    sol_stats = compute_lottery_stats("Astro Sol", all_sol)
    luna_stats = compute_lottery_stats("Astro Luna", all_luna)

    ambos_sorteos = sorted(
        sol_stats["sorteos"] + luna_stats["sorteos"],
        key=lambda x: (x["Fecha"], int(x["Sorteo"]) if x["Sorteo"].isdigit() else 0),
        reverse=True,
    )

    predicciones = {
        "sol": compute_probabilistic_prediction(sol_stats["sorteos"], "Astro Sol"),
        "luna": compute_probabilistic_prediction(luna_stats["sorteos"], "Astro Luna"),
        "ambos": compute_probabilistic_prediction(ambos_sorteos, "Ambos"),
    }

    temporadas = {
        "sol": compute_seasonal_stats(sol_stats["sorteos"]),
        "luna": compute_seasonal_stats(luna_stats["sorteos"]),
        "ambos": compute_seasonal_stats(ambos_sorteos),
    }

    now_utc = dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")
    output = {
        "metadata": {
            "generado_en": now_utc,
            "fuente": URL_HISTORICO,
            "fecha_inicio_estudio": START_DATE.isoformat(),
            "muestra_sol": sol_stats["kpis"]["total_sorteos"],
            "muestra_luna": luna_stats["kpis"]["total_sorteos"],
        },
        "predicciones": predicciones,
        "temporadas": temporadas,
        "sol": sol_stats,
        "luna": luna_stats,
    }

    DATA_PATH.parent.mkdir(parents=True, exist_ok=True)
    with open(DATA_PATH, "w", encoding="utf-8") as f:
        json.dump(output, f, ensure_ascii=False, indent=2)

    print(
        f"Guardado {DATA_PATH}: Sol={sol_stats['kpis']['total_sorteos']} "
        f"({sol_stats['kpis']['fecha_inicio']} -> {sol_stats['kpis']['fecha_fin']}), "
        f"Luna={luna_stats['kpis']['total_sorteos']} "
        f"({luna_stats['kpis']['fecha_inicio']} -> {luna_stats['kpis']['fecha_fin']})"
    )
    print(
        f"Predicciones: Sol={predicciones['sol']['numero']}, "
        f"Luna={predicciones['luna']['numero']}, "
        f"Ambos={predicciones['ambos']['numero']}"
    )


if __name__ == "__main__":
    main()
