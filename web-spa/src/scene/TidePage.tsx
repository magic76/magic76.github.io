import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { places, type Place } from "./locations";
import { mountScene, type Card, type Status } from "./scene";
import { sceneTopics, type Topic } from "./topics";
import "./tide.css";
const SceneCall = lazy(() => import("./SceneCall").then((m) => ({ default: m.SceneCall })));

export default function TidePage() {
  const { pathname, search } = useLocation();
  const params = new URLSearchParams(search);
  const place = pathname.includes("/interior")
    ? (places.find((p) => p.id === params.get("room")) ?? places.find((p) => p.id === "home"))
    : undefined;
  const qa = params.get("qa") === "1" || params.get("qa") === "end";
  const [calling, setCalling] = useState(qa && !!place);
  const [checked, setChecked] = useState<Record<string, string[]>>(() =>
    qa && place ? { [place.id]: sceneTopics[place.id].topics.slice(0, 2).map((t) => t.id) } : {},
  );
  const [active, setActive] = useState<Topic | null>(() => (qa && place ? sceneTopics[place.id].topics[2] : null));
  const [glow, setGlow] = useState<string | null>(null);
  const marksRef = useRef<((c: string[], g: string | null) => void) | null>(null);
  const registerMarks = useCallback((fn: (c: string[], g: string | null) => void) => (marksRef.current = fn), []);
  const roomChecked = useMemo(() => (place ? (checked[place.id] ?? []) : []), [place, checked]);
  useEffect(() => {
    if (!place) return;
    marksRef.current?.(
      sceneTopics[place.id].topics.filter((t) => roomChecked.includes(t.id)).map((t) => t.entry),
      glow,
    );
  }, [place, roomChecked, glow]);
  const pick = (topic: Topic) => {
    if (!place) return;
    setActive(topic);
    setChecked((prev) => {
      const list = prev[place.id] ?? [];
      return list.includes(topic.id) ? prev : { ...prev, [place.id]: [...list, topic.id] };
    });
  };
  return (
    <>
      <World
        key={place?.id ?? "map"}
        place={place}
        calling={calling}
        onStartCall={() => setCalling(true)}
        onPickEntry={(entry) => {
          const topic = place && sceneTopics[place.id].topics.find((t) => t.entry === entry);
          if (topic) pick(topic);
        }}
        registerMarks={registerMarks}
      />
      {calling && place && (
        <Suspense fallback={null}>
          <SceneCall
            roomId={place.id}
            checked={roomChecked}
            active={active}
            qa={qa}
            onPick={pick}
            onGlow={setGlow}
            onClose={() => {
              setCalling(false);
              setGlow(null);
            }}
          />
        </Suspense>
      )}
    </>
  );
}

function World({ place, calling, onStartCall, onPickEntry, registerMarks }: {
  place?: Place;
  calling: boolean;
  onStartCall: () => void;
  onPickEntry: (entry: string) => void;
  registerMarks: (fn: (c: string[], g: string | null) => void) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<ReturnType<typeof mountScene> | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [card, select] = useState<Card | null>(null);
  const pickRef = useRef(onPickEntry);
  pickRef.current = onPickEntry;
  useEffect(() => {
    const view = mountScene(host.current!, place, select, setStatus, (e) => pickRef.current(e));
    scene.current = view;
    registerMarks(view.setMarks);
    return () => {
      scene.current = null;
      view.dispose();
    };
  }, [place, registerMarks]);
  useEffect(() => {
    scene.current?.setCallFraming(calling);
  }, [calling]);
  const hostName = place ? sceneTopics[place.id].host : "";
  return (
    <main className="tide" lang="zh-Hant" data-state={status} data-calling={calling || undefined}>
      <title>{place ? place.name + " · Koolo World" : "Koolo World"}</title>
      <div className="tide-stage" ref={host} />
      <header>
        <Link to={place ? "/tide/" : "/learn/"} aria-label={place ? "世界地圖" : "Koolo"}>
          <span aria-hidden="true">‹</span>
          {!calling && (place ? "世界地圖" : "Koolo")}
        </Link>
        {calling && place ? (
          <nav className="tide-rooms" aria-label="通話中切換場景">
            {places.map((p) => (
              <Link key={p.id} to={p.href} aria-current={p.id === place.id ? "page" : undefined}>{p.name}</Link>
            ))}
          </nav>
        ) : (
          <>
            <h1>{place?.name ?? "Koolo World"}</h1>
            {place && status === "ready" && <button onClick={() => scene.current?.reset()}>回到入口</button>}
          </>
        )}
      </header>
      {status === "ready" ? (
        <>
          {!calling && <div className="tide-tip">{place ? "拖曳環顧 · 點擊物件探索" : "拖曳旋轉小鎮 · 點選建築探索"}</div>}
          {place && !calling && (
            <div className="tide-startbar">
              <button className="tide-primary" onClick={onStartCall}>和{hostName}聊天</button>
              <nav aria-label="切換場景">
                {places.filter((p) => p.id !== place.id).map((p) => (
                  <Link key={p.id} to={p.href}>{p.name}</Link>
                ))}
              </nav>
            </div>
          )}
          {card && !calling && (
            <section className="tide-card" aria-live="polite">
              <h2>{card.name}</h2>
              <p>{card.description}</p>
              {card.href && <Link to={card.href}>{place ? "開啟功能" : "進入"}</Link>}
              <button onClick={() => select(null)}>{place ? "繼續探索" : "關閉"}</button>
            </section>
          )}
        </>
      ) : (
        <section className="tide-list">
          <p role="status">{status === "loading" ? "場景載入中…" : "3D 場景暫時無法顯示，仍可直接進入。"}</p>
          {place ? (
            <>
              <button className="tide-primary" onClick={onStartCall}>和{hostName}聊天（無 3D）</button>
              <Link to={place.direct}>直接進入學習</Link>
            </>
          ) : (
            places.map((p) => (
              <Link key={p.id} to={p.href}>
                {p.name} · {p.id === "cafe" ? "情境口說" : p.id === "home" ? "生活便利貼" : "AI 老師"}
              </Link>
            ))
          )}
        </section>
      )}
    </main>
  );
}
