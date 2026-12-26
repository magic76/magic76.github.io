import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { places, type Place } from "./locations";
import { mountScene, type Card, type Status } from "./scene";
import "./tide.css";

export default function TidePage() {
  const { pathname, search } = useLocation();
  const room = new URLSearchParams(search).get("room");
  const place = pathname.includes("/interior")
    ? (places.find((p) => p.id === room) ?? places.find((p) => p.id === "home"))
    : undefined;
  return <World key={place?.id ?? "map"} place={place} />;
}

function World({ place }: { place?: Place }) {
  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<ReturnType<typeof mountScene> | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [card, select] = useState<Card | null>(null);
  useEffect(() => {
    const view = mountScene(host.current!, place, select, setStatus);
    scene.current = view;
    return () => {
      scene.current = null;
      view.dispose();
    };
  }, [place]);
  return (
    <main className="tide" lang="zh-Hant" data-state={status}>
      <title>{place ? place.name + " · Koolo World" : "Koolo World"}</title>
      <div className="tide-stage" ref={host} />
      <header>
        <Link to={place ? "/tide/" : "/learn/"}>
          <span aria-hidden="true">‹</span>
          {place ? "世界地圖" : "Koolo"}
        </Link>
        <h1>{place?.name ?? "Koolo World"}</h1>
        {place && status === "ready" && <button onClick={() => scene.current?.reset()}>回到入口</button>}
      </header>
      {status === "ready" ? (
        <>
          <div className="tide-tip">{place ? "拖曳環顧 · 點擊物件探索" : "拖曳旋轉小鎮 · 點選建築探索"}</div>
          {card && (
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
            <Link to={place.direct}>直接進入學習</Link>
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
