import React, { useEffect, useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";
import { Box, Pause, Play, Maximize2 } from "lucide-react";
import Factory from "./Factory.jsx";
import { MACHINES, TYPES, PRODUCTS, fmtTime, workMinutes } from "./engine.js";
import "./twinDashboard.css";

const number = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 0 });
const statuses = {
  running: "Выпуск",
  setup: "Наладка",
  maintenance: "ТО",
  repair: "Ремонт",
  waiting: "Ожидание",
  idle: "Свободна",
  break: "Перерыв",
};
const rate = (epoch) =>
  PRODUCTS.reduce((sum, p) => sum + (epoch.rates[p]?.pack || 0), 0);
function Spark({ values }) {
  const max = Math.max(1, ...values),
    min = Math.min(0, ...values);
  const points = values
    .map(
      (v, i) =>
        `${(i / Math.max(1, values.length - 1)) * 90},${30 - ((v - min) / (max - min)) * 26}`,
    )
    .join(" ");
  return (
    <svg viewBox="0 0 94 34" aria-hidden="true">
      <polyline points={points} fill="none" stroke="currentColor" />
      <rect
        x="88"
        y={28 - ((values.at(-1) - min) / (max - min)) * 26}
        width="4"
        height="4"
        fill="#ecece7"
      />
    </svg>
  );
}
export default function TwinDashboard({
  result,
  time,
  setTime,
  playing,
  setPlaying,
  flows,
  states,
  selected,
  onSelect,
  view,
  setView,
  onSchedule,
  children,
}) {
  const [windowMinutes, setWindowMinutes] = useState(60);
  const [expanded, setExpanded] = useState(false);
  useEffect(() => {
    if (!expanded) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const escape = event => { if (event.key === "Escape") setExpanded(false); };
    window.addEventListener("keydown", escape);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", escape);
    };
  }, [expanded]);
  const epoch =
    result.epochs.find((e) => time >= e.start && time < e.end) ||
    result.epochs.at(-1);
  const currentRate = rate(epoch),
    active = MACHINES.filter((m) => states[m.id]?.status === "running").length;
  const completed = PRODUCTS.reduce(
    (sum, p) =>
      sum +
      epoch.finalStart[p] +
      (epoch.final[p] - epoch.finalStart[p]) *
        Math.max(
          0,
          Math.min(1, (time - epoch.start) / (epoch.end - epoch.start)),
        ),
    0,
  );
  const history = useMemo(() => {
    const start = Math.max(0, time - windowMinutes);
    const points = [
      {
        minute: start,
        value: rate(
          result.epochs.find((e) => start >= e.start && start < e.end) ||
            result.epochs[0],
        ),
      },
    ];
    for (const e of result.epochs)
      if (e.start > start && e.start < time)
        points.push({ minute: e.start, value: rate(e) });
    points.push({ minute: time, value: currentRate });
    return points;
  }, [result, time, windowMinutes, currentRate]);
  const events = useMemo(
    () =>
      MACHINES.flatMap((m) =>
        (result.timeline[m.id] || []).map((event, index) => ({
          ...event,
          machine: m,
          index,
        })),
      )
        .filter((e) => e.start <= time)
        .sort(
          (a, b) =>
            b.start - a.start || a.machine.id.localeCompare(b.machine.id),
        )
        .slice(0, 7),
    [result, time],
  );
  const utilization = TYPES.map((type) => {
    const machines = MACHINES.filter((m) => m.type === type.id);
    const running = machines.reduce(
      (sum, m) =>
        sum +
        (result.timeline[m.id] || []).reduce(
          (total, e) =>
            total +
            (e.status === "running"
              ? Math.max(0, Math.min(time, e.end) - e.start)
              : 0),
          0,
        ),
      0,
    );
    return {
      ...type,
      value: (running / Math.max(1, workMinutes(0, time) * type.count)) * 100,
    };
  });
  const metricHistory = result.epochs.filter((e) => e.start <= time).slice(-24);
  const metrics = [
    [
      "Выпущено после PACK",
      number.format(completed),
      "лезвий",
      metricHistory.map((e) =>
        PRODUCTS.reduce((s, p) => s + e.finalStart[p], 0),
      ),
    ],
    [
      "Темп выпуска",
      number.format(currentRate),
      "лезвий/мин",
      metricHistory.map(rate),
    ],
    [
      "Занято персонала",
      epoch.used,
      "/ " + epoch.available + " чел.",
      metricHistory.map((e) => e.used),
    ],
    [
      "Машины в работе",
      active,
      "/ " + MACHINES.length,
      metricHistory.map(
        (e) =>
          MACHINES.filter((m) =>
            result.timeline[m.id].some(
              (a) =>
                a.start <= e.start && a.end > e.start && a.status === "running",
            ),
          ).length,
      ),
    ],
  ];
  return (
    <section
      className={"twin-dashboard" + (expanded ? " twin-expanded" : "")}
      aria-label="Панель производственного участка"
    >
      <div className="twin-top">
        <span>
          <Box size={14} /> copper mountain <i>/</i> ОБЗОР УЧАСТКА
        </span>
        <div className="twin-window" aria-label="Период графика">
          {[15, 60, 720].map((n) => (
            <button
              key={n}
              aria-pressed={windowMinutes === n}
              onClick={() => setWindowMinutes(n)}
            >
              {n === 720 ? "Смена" : n + " мин"}
            </button>
          ))}
          <button
            aria-label={playing ? "Приостановить" : "Воспроизвести"}
            onClick={() => {
              if (time >= 2879) setTime(0);
              setPlaying(!playing);
            }}
          >
            {playing ? <Pause size={12} /> : <Play size={12} />}{" "}
            {playing ? "ПУСК" : "ПАУЗА"}
          </button>
        </div>
        <b>
          СМЕНА {Math.min(4, Math.floor(time / 720) + 1)} · {fmtTime(time)}
        </b>
        <button
          className="twin-fullscreen"
          aria-label={expanded ? "Свернуть панель" : "Развернуть панель"}
          onClick={() => setExpanded(value => !value)}
        >
          <Maximize2 size={14} />
        </button>
      </div>
      <div className="twin-metrics">
        {metrics.map(([label, value, unit, values]) => (
          <div className="twin-metric" key={label}>
            <span>{label}</span>
            <div>
              <strong>{value}</strong>
              <small>{unit}</small>
            </div>
            <span className="twin-note">На выбранный момент</span>
            <Spark values={values} />
          </div>
        ))}
      </div>
      <div className="twin-middle">
        <section className="twin-floor">
          <div className="twin-heading">
            <h2>Цифровой участок</h2>
            <button onClick={() => setView(view === "iso" ? "top" : "iso")}>
              <Maximize2 size={12} />
              {view === "iso" ? "Изометрия" : "Вид сверху"} · 43 машины
            </button>
          </div>
          <div className="twin-model">
            <Factory
              flows={flows}
              states={states}
              selected={selected}
              onSelect={onSelect}
              view={view}
            />
          </div>
          <div className="twin-selection">
            <button onClick={onSchedule}>
              {MACHINES.find((m) => m.id === selected)?.name} ↗
            </button>
            <span className={states[selected]?.status}>
              {statuses[states[selected]?.status]} ·{" "}
              {number.format(flows.machineRates[selected] || 0)} лезвий/мин
            </span>
            <small>Вращайте модель · выберите станок</small>
          </div>
        </section>
        <section className="twin-throughput">
          <div className="twin-heading">
            <h2>Выпуск участка</h2>
            <span>ЛЕЗВИЙ / МИН</span>
          </div>
          <div className="twin-chart">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={history}
                margin={{ top: 20, right: 12, bottom: 10, left: 8 }}
              >
                <CartesianGrid vertical={false} stroke="#ffffff08" />
                <XAxis
                  type="number"
                  domain={[
                    Math.max(0, time - windowMinutes),
                    Math.max(1, time),
                  ]}
                  dataKey="minute"
                  tickFormatter={(v) => fmtTime(v).split(" ")[1]}
                  tick={{ fill: "#93938e", fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                  minTickGap={45}
                />
                <YAxis
                  orientation="right"
                  width={48}
                  tick={{ fill: "#93938e", fontSize: 10 }}
                  tickFormatter={(v) => number.format(v)}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  labelFormatter={(v) => fmtTime(v)}
                  formatter={(v) => [
                    number.format(v) + " лезвий/мин",
                    "Выпуск",
                  ]}
                  contentStyle={{
                    background: "#191919",
                    border: "1px solid #555",
                    color: "#eee",
                    fontSize: 12,
                  }}
                />
                <Area
                  type="stepAfter"
                  dataKey="value"
                  stroke="#efefe9"
                  strokeWidth={1.5}
                  fill="#ffffff0b"
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>
      <div className="twin-bottom">
        <section>
          <div className="twin-heading">
            <h2>Загрузка оборудования</h2>
            <span>% РАБОЧЕГО ВРЕМЕНИ</span>
          </div>
          <div className="twin-load">
            {utilization.map((t) => (
              <button
                key={t.id}
                onClick={() =>
                  onSelect(MACHINES.find((m) => m.type === t.id).id)
                }
              >
                <span>{t.name}</span>
                <i>
                  <em style={{ width: Math.min(100, t.value) + "%" }} />
                </i>
                <b>{t.value.toFixed(1)}%</b>
              </button>
            ))}
          </div>
        </section>
        <section>
          <div className="twin-heading">
            <h2>Состояния машин</h2>
            <span>{active} В РАБОТЕ</span>
          </div>
          <div className="twin-map">
            {MACHINES.map((m) => (
              <button
                key={m.id}
                className={states[m.id]?.status}
                aria-label={m.name + " · " + statuses[states[m.id]?.status]}
                aria-pressed={selected === m.id}
                title={m.name + " · " + statuses[states[m.id]?.status]}
                onClick={() => onSelect(m.id)}
              >
                <span>{m.id.toUpperCase()}</span>
              </button>
            ))}
          </div>
          <div className="twin-key">
            {Object.entries(statuses)
              .filter(([id]) => id !== "idle")
              .map(([id, label]) => (
                <span key={id}>
                  <i className={id} />
                  {label}
                </span>
              ))}
          </div>
        </section>
        <section>
          <div className="twin-heading">
            <h2>Журнал событий</h2>
            <span>НОВЫЕ СВЕРХУ</span>
          </div>
          <div className="twin-events">
            {events.map((e) => (
              <button
                key={e.machine.id + e.index}
                onClick={() => {
                  setPlaying(false);
                  setTime(e.start);
                  onSelect(e.machine.id);
                }}
              >
                <time>{fmtTime(e.start).replace(" ", " · ")}</time>
                <b>{e.machine.id.toUpperCase()}</b>
                <span>
                  {statuses[e.status]}
                  {e.product ? " · " + e.product : ""}
                  {e.validation ? " · валидация" : ""}
                </span>
              </button>
            ))}
          </div>
        </section>
      </div>
      <details className="twin-inspector">
        <summary>
          Подробности выбранной машины ·{" "}
          {MACHINES.find((m) => m.id === selected)?.name}
        </summary>
        {children}
        <details className="twin-flows">
          <summary>Расчёт потоков · {flows.links.length}</summary>
          <p>Лезвий/мин. Подача распределена между работающими машинами.</p>
          {flows.links.map((link) => (
            <div key={link.product + link.from + link.to}>
              <span>
                {link.product} · {link.from} → {link.to}
              </span>
              <b>{number.format(link.rate)}</b>
            </div>
          ))}
        </details>
      </details>
    </section>
  );
}
