import { Suspense, lazy, useEffect, useMemo, useRef, useState } from "react";
import { findMap, maps, type MapEntry } from "./maps";
import { useHashId } from "./hash";
import { Scene, startPose } from "./venue-view/Scene";
import { Minimap } from "./venue-view/Minimap";
import { Search } from "./booth-finder/Search";
import { stageOfKey } from "./maps/types";
import { Legend } from "./booth-finder/Legend";
import { DebugHud } from "./venue-view/DebugInspector";
import { BoothProbe, MouseModeToggle, MousePad, RoadHud, TouchControls, ViewToggle } from "./venue-view/ViewControls";
import { getMouseOnly, isTypingTarget, newMoveInput, setMouseOnly, useMouseOnly, useMoveKeys, type MoveInput, type Pose, type ViewMode } from "./venue-view/walk";

// Shown only on demand, so each loads as its own chunk: the booth card (with react-tweet), the stage card, credits.
const loadPanel = () => import("./booth-finder/Panel");
const Panel = lazy(() => loadPanel().then((m) => ({ default: m.Panel })));
const StagePanel = lazy(() => import("./booth-finder/StagePanel").then((m) => ({ default: m.StagePanel })));
const CreditsPage = lazy(() => import("./credits/Credits").then((m) => ({ default: m.CreditsPage })));

export const App = () => {
  const hashId = useHashId();
  const [route, section] = hashId.split("/");
  const isCredits = route === "credits";
  const entry = findMap(hashId) ?? maps[0];
  useEffect(() => {
    if (!isCredits && !findMap(hashId)) window.location.replace(`#/${entry.id}`);
  }, [hashId, entry.id, isCredits]);
  if (isCredits)
    return (
      <Suspense fallback={null}>
        <CreditsPage section={section} />
      </Suspense>
    );
  return <MapView key={entry.id} entry={entry} />;
};

interface MapViewProps {
  entry: MapEntry;
}

const MapView = ({ entry }: MapViewProps) => {
  const { data, meta } = entry;
  const [selected, setSelected] = useState<string | null>(null);
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [flyKey, setFlyKey] = useState(0);
  const [view, setView] = useState<ViewMode>("road");
  const [input] = useState<MoveInput>(newMoveInput);
  const pose = useRef<Pose | null>(startPose(data));
  useMoveKeys(input);
  const mouseOnly = useMouseOnly();
  // The booth card and the crawled notice posts (1.7 MB) load once the browser is idle, after the scene's own loading,
  // so a card usually draws its embeds on first paint without the download competing with the map. A card opened
  // sooner loads them itself.
  useEffect(() => {
    const load = meta.loadTweets;
    const preload = () => void loadPanel().then((m) => load && m.preloadTweets(load));
    if (!window.requestIdleCallback) {
      const t = setTimeout(preload, 5000);
      return () => clearTimeout(t);
    }
    const id = requestIdleCallback(preload, { timeout: 15000 });
    return () => cancelIdleCallback(id);
  }, [meta]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== "KeyV" || e.repeat || e.ctrlKey || e.metaKey || e.altKey || isTypingTarget(e.target)) return;
      setView((v) => (v === "drone" ? "road" : "drone"));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const visible = useMemo(
    () => data.booths.filter((b) => !hidden.has(b.category)),
    [data.booths, hidden],
  );
  const selectedBooth = data.booths.find((b) => b.code === selected) ?? null;
  const selectedStage = stageOfKey(selected);
  // The card stays mounted after a close until its exit animation (the entrance played in reverse) ends.
  const [shownCode, setShownCode] = useState<string | null>(selected);
  useEffect(() => {
    if (selected !== null) setShownCode(selected);
  }, [selected]);
  // While a stage card is open the booth card is gone at once, and the other way round (no stacked cards).
  const shownBooth = selectedBooth ?? (selectedStage ? null : (data.booths.find((b) => b.code === shownCode) ?? null));
  const shownStage = selectedStage ?? (selectedBooth ? null : stageOfKey(shownCode));
  const closing = selectedBooth === null && shownBooth !== null;
  const stageClosing = selectedStage === null && shownStage !== null;
  const closePanel = () => {
    setSelected(null);
    // Road view: closing the card goes straight back to mouse look; the click is the gesture the lock needs.
    // Touch screens have no pointer lock (and no mouse look to return to).
    if (view === "road" && !getMouseOnly() && matchMedia("(pointer: fine)").matches) void document.querySelector<HTMLCanvasElement>(".main canvas")?.requestPointerLock?.();
  };

  const toggle = (cat: string) =>
    setHidden((h) => {
      const n = new Set(h);
      if (n.has(cat)) n.delete(cat);
      else n.add(cat);
      return n;
    });

  return (
    <div className={mouseOnly ? "app mouse-only" : "app"}>
      <header className="header">
        <img className="logo" src={meta.logo} alt={`${data.title} logo`} />
        <div className="title">
          <h1>Boken</h1>
          <p>
            {data.title} · {data.venue} · {data.dates[0]}
            {data.dates.length > 1 ? ` ~ ${data.dates[data.dates.length - 1].slice(5)}` : ""}
          </p>
        </div>
      </header>
      <main className="main">
        <Scene
          data={data}
          booths={visible}
          selected={selected}
          flyKey={flyKey}
          view={view}
          input={input}
          pose={pose}
          onSelect={setSelected}
        />
        <div className="overlay">
          <Search
            booths={data.booths}
            onPick={(code) => {
              const booth = data.booths.find((b) => b.code === code);
              if (booth) {
                setHidden((h) => {
                  if (!h.has(booth.category)) return h;
                  const n = new Set(h);
                  n.delete(booth.category);
                  return n;
                });
              }
              setSelected(code);
              setFlyKey((k) => k + 1);
            }}
          />
          <Legend categories={data.categories} hidden={hidden} onToggle={toggle} />
          <ViewToggle view={view} onChange={setView} />
          <MouseModeToggle on={mouseOnly} onChange={setMouseOnly} />
        </div>
        {view === "road" && <TouchControls input={input} />}
        {mouseOnly && <MousePad view={view} input={input} />}
        {view === "road" && <DebugHud />}
        {view === "road" && <RoadHud panelOpen={selectedBooth !== null || selectedStage !== null} />}
        {view === "road" && <BoothProbe data={data} />}
        {view === "road" && <Minimap data={data} booths={visible} selected={selected} pose={pose} />}
        {view === "road" && (shownBooth || shownStage) && <div className={closing || stageClosing ? "panel-dim closing" : "panel-dim"} aria-hidden onClick={closePanel} />}
        <Suspense fallback={null}>
          {shownBooth && (
            <Panel
              key={shownBooth.code}
              booth={shownBooth}
              closing={closing}
              onClosed={() => setShownCode(null)}
              category={data.categories[shownBooth.category]}
              showsLogoCredit={meta.showsExhibitorLogos}
              loadTweets={meta.loadTweets}
              loadTimelines={meta.loadTimelines}
              onClose={closePanel}
            />
          )}
          {shownStage && (
            <StagePanel
              key={shownStage}
              stage={shownStage}
              year={Number(data.dates[0].slice(0, 4))}
              loadStages={meta.loadStages}
              closing={stageClosing}
              onClosed={() => setShownCode(null)}
              onClose={closePanel}
            />
          )}
        </Suspense>
      </main>
      <footer className="footer">
        Boken은 비공식 팬 프로젝트입니다 / Unofficial fan project. ·{" "}
        <a href={`#/credits/${entry.id}`}>출처 및 저작권 / Credits</a>
      </footer>
    </div>
  );
};
