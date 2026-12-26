import React from "react";
import { registerRoot, Composition, AbsoluteFill, useCurrentFrame, useVideoConfig, interpolate, spring, Sequence } from "remotion";
const ease = (f, a, b) => interpolate(f, [a, b], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
const Word = ({ t, at, size = 150, y = 0 }) => { const f = useCurrentFrame(); const { fps } = useVideoConfig(); const s = spring({ frame: f - at, fps, config: { damping: 18, stiffness: 140 } }); return <div style={{ position: "absolute", left: 60, right: 60, top: 820 + y, textAlign: "center", fontFamily: "Inter", fontWeight: 800, letterSpacing: "-0.045em", lineHeight: 0.95, fontSize: size, color: "#fff", opacity: s, transform: `translateY(${(1 - s) * 60}px) scale(${0.94 + 0.06 * s})` }}>{t}</div>; };
const Scene = () => {
  const f = useCurrentFrame();
  const glow = ease(f, 0, 60);
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% ${70 - glow * 20}%, rgba(255,255,255,${0.10 * glow}) 0%, rgba(0,0,0,0) 60%)` }} />
      <Sequence from={0} durationInFrames={75}><Word t="13:05." at={0} size={230} /><Word t="No prayer room." at={18} size={96} y={230} /></Sequence>
      <Sequence from={75} durationInFrames={75}><Word t="Meetings. Trains. Campus." at={0} size={110} /></Sequence>
      <Sequence from={150} durationInFrames={90}><Word t="YAQEEN" at={0} size={200} /><Word t="Remotion pipeline proof" at={20} size={44} y={210} /></Sequence>
    </AbsoluteFill>
  );
};
registerRoot(() => <Composition id="Proof" component={Scene} durationInFrames={240} fps={30} width={1080} height={1920} />);
