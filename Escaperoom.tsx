import React, { useEffect, useMemo, useRef, useState } from "react";
import Phaser from "phaser";
import { Button } from "@/components/ui/button";
import Flower from "./Flower";

// Simple Phaser-based RPG following the provided ground structure (key + door, overlay, HUD, touch controls)
// Cleanly wrapped as a React component

const TILE = 48;
const MAP: number[][] = [
  [1,1,1,1,1,1,1,1,1,1,1,1,1,1],
  [1,0,0,0,0,0,0,0,0,0,0,2,0,1],
  [1,0,1,1,0,1,1,1,1,1,0,1,0,1],
  [1,0,1,0,0,0,0,0,0,1,0,1,0,1],
  [1,0,1,0,1,1,1,1,0,1,0,1,0,1],
  [1,0,0,0,0,0,0,1,0,0,0,0,0,1],
  [1,1,1,1,1,1,0,1,1,1,1,1,0,1],
  [1,0,0,0,0,0,0,0,0,0,0,0,3,1],
  [1,1,1,1,1,1,1,1,1,1,1,1,1,1],
];

// Shared mutable references between Phaser scene and React UI
type SceneApi = { 
  scene?: Phaser.Scene;
  world?: Phaser.Physics.Arcade.World;
  player?: Phaser.Types.Physics.Arcade.SpriteWithDynamicBody;
  tilesGroup?: Phaser.Physics.Arcade.StaticGroup;
  keyZone?: Phaser.Physics.Arcade.Image | null;
  doorZone?: Phaser.Physics.Arcade.Image | null;
  cursors?: Phaser.Types.Input.Keyboard.CursorKeys;
  hasKey: boolean;
  setHasKey?: (v: boolean) => void;
  openOverlay?: (title: string, text: string, action: OverlayAction, actionLabel?: string) => void;
  showHint?: (text: string) => void;
  finish?: () => void;
  touch: { left: boolean; right: boolean; up: boolean; down: boolean };
};

const sceneApiDefault: SceneApi = { hasKey: false, touch: { left: false, right: false, up: false, down: false } };

type OverlayAction = "pickupKey" | "openDoor" | "none";

type OverlayState = {
  visible: boolean;
  title: string;
  text: string;
  action: OverlayAction;
  actionLabel?: string;
};

const usePhaserGame = (container: React.RefObject<HTMLDivElement>, apiRef: React.MutableRefObject<SceneApi>) => {
  useEffect(() => {
    if (!container.current) return;

    // Local helpers for texture creation (replicates your ground structure visuals)
    const createTextures = (scene: Phaser.Scene) => {
      const g = scene.add.graphics({ x: 0, y: 0 });
      // floor
      g.fillStyle(0x0b2133, 1); g.fillRect(0, 0, TILE, TILE);
      g.lineStyle(2, 0x09263a, 1); g.strokeRect(0, 0, TILE, TILE);
      g.generateTexture("floor", TILE, TILE); g.clear();
      // wall
      g.fillStyle(0x223344, 1); g.fillRect(0, 0, TILE, TILE);
      g.fillStyle(0x1b2430, 1); for (let i = 0; i < 6; i++) { g.fillRect(4 + i * 6, 30, 3, 6); }
      g.generateTexture("wall", TILE, TILE); g.clear();
      // key
      g.fillStyle(0xfacc15, 1); g.fillRect(0, 0, 28, 14);
      g.fillStyle(0xeab308, 1); g.fillRect(18, 4, 8, 6);
      g.generateTexture("key", 28, 14); g.clear();
      // door closed
      g.fillStyle(0x5b21b6, 1); g.fillRect(0, 0, TILE, TILE);
      g.fillStyle(0x000000, 0.25); g.fillRect(8, 8, TILE - 16, TILE - 16);
      g.generateTexture("door_closed", TILE, TILE); g.clear();
      // door open
      g.fillStyle(0x06b6d4, 1); g.fillRect(0, 0, TILE, TILE);
      g.generateTexture("door_open", TILE, TILE); g.clear();
      // player
      g.fillStyle(0xffb86b, 1); g.fillRoundedRect(0, 0, 36, 40, 8);
      g.lineStyle(2, 0x4b2e13, 1); g.strokeRoundedRect(0, 0, 36, 40, 8);
      g.generateTexture("player", 36, 40); g.clear();
    };

    // Scene definition
    class MainScene extends Phaser.Scene {
      constructor() { super("main"); }
      preload() {}
      create() {
        apiRef.current.scene = this;
        apiRef.current.world = this.physics.world as Phaser.Physics.Arcade.World;
        createTextures(this);

        const tilesGroup = this.physics.add.staticGroup();
        apiRef.current.tilesGroup = tilesGroup;

        let keyZone: Phaser.Physics.Arcade.Image | null = null;
        let doorZone: Phaser.Physics.Arcade.Image | null = null;

        // Build map
        for (let y = 0; y < MAP.length; y++) {
          for (let x = 0; x < MAP[y].length; x++) {
            const v = MAP[y][x];
            const px = x * TILE + TILE / 2;
            const py = y * TILE + TILE / 2;
            if (v === 1) {
              tilesGroup.create(px, py, "wall").refreshBody();
            } else {
              this.add.image(px, py, "floor");
            }
            if (v === 2) {
              keyZone = this.physics.add.staticImage(px, py, "key");
              keyZone.setData("type", "key");
            }
            if (v === 3) {
              doorZone = this.physics.add.staticImage(px, py, "door_closed");
              doorZone.setData("type", "door");
            }
          }
        }
        apiRef.current.keyZone = keyZone;
        apiRef.current.doorZone = doorZone;

        // Player
        const player = this.physics.add.sprite(TILE * 2, TILE * 2, "player");
        player.setCollideWorldBounds(true);
        player.setSize(30, 36);
        apiRef.current.player = player;

        this.physics.add.collider(player, tilesGroup);
        if (keyZone) this.physics.add.overlap(player, keyZone, (_p, zone) => {
          apiRef.current.openOverlay?.(
            "Hmm...",
            "Da liegt etwas Glänzendes. Könnte das ein Schlüssel sein?",
            "pickupKey",
            "Aufheben"
          );
          player.setVelocity(0, 0);
        });
        if (doorZone) this.physics.add.overlap(player, doorZone, (_p, zone) => {
          if (apiRef.current.hasKey) {
            apiRef.current.openOverlay?.(
              "Tür",
              "Die Tür passt zum Schlüssel. Möchtest du sie öffnen?",
              "openDoor",
              "Öffnen"
            );
          } else {
            apiRef.current.openOverlay?.(
              "Verschlossene Tür",
              "Die Tür ist verschlossen. Hmmm... wo ist der Schlüssel?",
              "none",
              "OK"
            );
          }
          player.setVelocity(0, 0);
        });

        const cursors = this.input.keyboard.createCursorKeys();
        apiRef.current.cursors = cursors;
        this.cameras.main.startFollow(player, true, 0.08, 0.08);

        apiRef.current.showHint?.("Willkommen! Vielleicht liegt der Schlüssel irgendwo im Raum...");
      }
      update() {
        const speed = 140;
        const c = apiRef.current.cursors!;
        const t = apiRef.current.touch;
        let vx = 0, vy = 0;
        if (c.left?.isDown || t.left) vx = -1;
        if (c.right?.isDown || t.right) vx = 1;
        if (c.up?.isDown || t.up) vy = -1;
        if (c.down?.isDown || t.down) vy = 1;
        if (!apiRef.current.player) return;
        if (vx !== 0 && vy !== 0) { vx *= 0.7071; vy *= 0.7071; }
        apiRef.current.player.setVelocity(vx * speed, vy * speed);
        if (vx !== 0 || vy !== 0) {
          apiRef.current.player.rotation = Math.atan2(vy, vx);
        }
      }
    }

    const width = container.current.clientWidth || Math.min(900, window.innerWidth);
    const height = container.current.clientHeight || Math.min(600, window.innerHeight * 0.7);

    const game = new Phaser.Game({
      type: Phaser.AUTO,
      width,
      height,
      parent: container.current,
      backgroundColor: "#071026",
      physics: { default: "arcade", arcade: { debug: false } },
      scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
      scene: MainScene,
    });

    const onResize = () => {
      const w = container.current ? container.current.clientWidth : Math.min(900, window.innerWidth);
      const h = container.current ? container.current.clientHeight : Math.min(600, window.innerHeight * 0.7);
      game.scale.resize(w, h);
    };
    window.addEventListener("resize", onResize);

    return () => {
      window.removeEventListener("resize", onResize);
      game.destroy(true);
    };
  }, [container, apiRef]);
};

const PhaserRPG: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const apiRef = useRef<SceneApi>({ ...sceneApiDefault });

  // HUD / Overlays
  const [hint, setHint] = useState("Ziel: Finde den Schlüssel und öffne die Tür 🎁");
  const [overlay, setOverlay] = useState<OverlayState>({ visible: false, title: "", text: "", action: "none" });
  const [hasKey, setHasKey] = useState(false);
  const [finished, setFinished] = useState(false);

  // Bridge functions available to the scene
  apiRef.current.setHasKey = setHasKey;
  apiRef.current.openOverlay = (title, text, action, actionLabel) => {
    setOverlay({ visible: true, title, text, action, actionLabel });
    apiRef.current.world?.pause();
  };
  apiRef.current.showHint = (text) => {
    setHint(text);
    window.setTimeout(() => setHint("Ziel: Finde den Schlüssel und öffne die Tür 🎁"), 6000);
  };
  apiRef.current.finish = () => setFinished(true);

  usePhaserGame(containerRef, apiRef);

  // Keep internal hasKey in sync for the scene
  useEffect(() => { apiRef.current.hasKey = hasKey; }, [hasKey]);

  // Overlay action handler
  const handleOverlayAction = () => {
    const action = overlay.action;
    if (action === "pickupKey") {
      if (apiRef.current.keyZone) { apiRef.current.keyZone.destroy(); apiRef.current.keyZone = null; }
      setHasKey(true);
      setOverlay((o) => ({ ...o, visible: false }));
      apiRef.current.world?.resume();
      apiRef.current.showHint?.("Du hast den Schlüssel aufgehoben! Vielleicht passt er an der Tür.");
    } else if (action === "openDoor") {
      if (apiRef.current.doorZone) apiRef.current.doorZone.setTexture("door_open");
      setOverlay((o) => ({ ...o, visible: false }));
      apiRef.current.world?.resume();
      // small delay then show final
      window.setTimeout(() => setFinished(true), 600);
    } else {
      setOverlay((o) => ({ ...o, visible: false }));
      apiRef.current.world?.resume();
    }
  };

  // Touch controls handlers
  const touchDown = (dir: keyof SceneApi["touch"]) => () => { apiRef.current.touch[dir] = true; };
  const touchUpAll = () => { apiRef.current.touch.left = apiRef.current.touch.right = apiRef.current.touch.up = apiRef.current.touch.down = false; };

  return (
    <main className="min-h-screen bg-hero/10">
      <header className="py-6">
        <div className="container text-center">
          <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight">Geburtstags Escape – Phaser RPG</h1>
          <p className="text-muted-foreground mt-2">Laufe mit Pfeiltasten. Finde den Schlüssel und öffne die Tür. Mobile: virtuelles Steuerkreuz.</p>
        </div>
      </header>

      <section className="container pb-16">
        <div className="relative mx-auto max-w-4xl">
          {/* HUD left */}
          <div className="absolute left-2 top-2 z-10">
            <div className="rounded-md px-3 py-2 bg-foreground/5 text-sm">{hint}</div>
          </div>
          {/* Inventory right */}
          <div className="absolute right-2 top-2 z-10 flex gap-2">
            <div className="w-12 h-12 rounded-md bg-foreground/5 flex items-center justify-center" title="Schlüssel">
              {hasKey ? <span aria-label="Schlüssel" role="img">🔑</span> : null}
            </div>
          </div>

          {/* Game container */}
          <div ref={containerRef} className="w-full h-[70vh] rounded-lg overflow-hidden border border-border bg-background"></div>

          {/* Touch controls (mobile) */}
          <div className="absolute right-2 bottom-4 z-10 select-none md:hidden" onPointerUp={touchUpAll} onPointerLeave={touchUpAll}>
            <div className="w-40 h-40 grid grid-cols-3 grid-rows-3 gap-2">
              <div />
              <Button variant="secondary" onPointerDown={touchDown("up")} aria-label="Hoch">▲</Button>
              <div />
              <Button variant="secondary" onPointerDown={touchDown("left")} aria-label="Links">◄</Button>
              <div />
              <Button variant="secondary" onPointerDown={touchDown("right")} aria-label="Rechts">►</Button>
              <div />
              <Button variant="secondary" onPointerDown={touchDown("down")} aria-label="Runter">▼</Button>
              <div />
            </div>
          </div>

          {/* Overlay dialog */}
          {overlay.visible && (
            <div className="absolute inset-0 z-20 flex items-center justify-center bg-background/70">
              <div className="w-[92%] max-w-md rounded-xl border border-border bg-gradient-to-b from-background to-background/80 p-4 shadow-xl">
                <h2 className="text-lg font-semibold mb-2">{overlay.title}</h2>
                <p className="text-muted-foreground mb-4">{overlay.text}</p>
                <div className="flex justify-end gap-2">
                  <Button variant="hero" onClick={handleOverlayAction}>{overlay.actionLabel || "OK"}</Button>
                </div>
              </div>
            </div>
          )}

          {/* Final flower screen */}
          {finished && (
            <div className="absolute inset-0 z-30 flex items-center justify-center bg-background/90">
              <div className="max-w-xl w-full p-4 text-center">
                <Flower message="Du hast es geschafft! Du darfst das Paket öffnen." />
                <div className="mt-6">
                  <Button variant="hero" onClick={() => { setFinished(false); setHasKey(false); apiRef.current.scene?.scene.restart(); }}>Nochmal spielen</Button>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>
    </main>
  );
};

export default PhaserRPG;
