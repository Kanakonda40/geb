import React from "react";

interface FlowerProps {
  message?: string;
}

const petals = new Array(6).fill(0);

export const Flower: React.FC<FlowerProps> = ({ message }) => {
  return (
    <div className="flex flex-col items-center gap-6">
      <div className="relative size-56 animate-flower">
        {/* Petals */}
        {petals.map((_, i) => {
          const angle = (i * 360) / petals.length;
          const delay = `${100 + i * 120}ms`;
          return (
            <div
              key={i}
              className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
              style={{ transform: `translate(-50%, -50%) rotate(${angle}deg)` }}
            >
              <div
                className="origin-bottom rounded-full bg-accent/90 shadow-md animate-petal"
                style={{
                  width: "56px",
                  height: "110px",
                  transform: "translateY(-28px)",
                  animationDelay: delay as React.CSSProperties["animationDelay"],
                  boxShadow: "var(--shadow-glow)",
                }}
              />
            </div>
          );
        })}
        {/* Center */}
        <div className="absolute left-1/2 top-1/2 size-16 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary shadow-lg" />
        {/* Stem */}
        <div className="absolute left-1/2 top-[60%] h-32 w-2 -translate-x-1/2 rounded-full bg-[hsl(var(--leaf))]/70" />
        {/* Leaf */}
        <div className="absolute left-1/2 top-[72%] -translate-x-1/2">
          <div
            className="absolute -left-8 h-6 w-12 -rotate-12 rounded-full bg-[hsl(var(--leaf-light))]/80"
            style={{ boxShadow: "var(--shadow-elevated)" }}
          />
          <div
            className="absolute -right-8 h-6 w-12 rotate-12 rounded-full bg-[hsl(var(--leaf-light))]/80"
            style={{ boxShadow: "var(--shadow-elevated)" }}
          />
        </div>
      </div>
      {message && (
        <p className="text-xl font-semibold text-foreground animate-fade-in text-center">
          {message}
        </p>
      )}
      <span className="sr-only" aria-live="polite">
        {message}
      </span>
    </div>
  );
};

export default Flower; 