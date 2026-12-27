import React from "react";
import { registerRoot, Composition, Still, AbsoluteFill, useCurrentFrame, useVideoConfig, interpolate, spring, Sequence } from "remotion";
/** Winter Collection weekly pack. Typographic only: no product is shown because no approved djellaba photography exists yet, and nothing here states a price, date or stock figure. */
const GOLD = "#b8975a", FONT = "Inter, Helvetica, Arial, sans-serif";
const CTA = "Free to register. No payment.";
const Frame = ({ children }) => <AbsoluteFill style={{ background: "#000", fontFamily: FONT, color: "#fff" }}><AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 80%, rgba(255,255,255,0.09) 0%, rgba(0,0,0,0) 60%)" }} />{children}</AbsoluteFill>;
const Mark = ({ s = 34 }) => <div style={{ position: "absolute", left: 0, right: 0, bottom: 110, textAlign: "center", letterSpacing: "0.5em", fontSize: s, fontWeight: 600, color: GOLD }}>YAQEEN</div>;
const Line = ({ t, at = 0, size = 120, y = 0, color = "#fff", weight = 800 }) => { const f = useCurrentFrame(); const { fps } = useVideoConfig(); const s = spring({ frame: f - at, fps, config: { damping: 18, stiffness: 140 } }); return <div style={{ position: "absolute", left: 70, right: 70, top: 760 + y, textAlign: "center", fontWeight: weight, letterSpacing: "-0.04em", lineHeight: 1.0, fontSize: size, color, opacity: Math.max(0, s), transform: `translateY(${(1 - s) * 50}px)` }}>{t}</div>; };
const Swatch = ({ c, at, y }) => { const f = useCurrentFrame(); const { fps } = useVideoConfig(); const s = spring({ frame: f - at, fps }); return <div style={{ position: "absolute", left: 440, top: y, width: 200, height: 200, borderRadius: 100, background: c, border: "2px solid rgba(255,255,255,0.35)", opacity: s, transform: `scale(${0.7 + 0.3 * s})` }} />; };

// beats: [fromFrame, durationFrames, elements]
const VIDEOS = {
  "V1-colour": { frames: 330, beats: [[0, 90, <><Swatch c="#0a0a0a" at={0} y={420} /><Line t="Black." at={8} size={150} y={0} /></>], [90, 90, <><Swatch c="#3a3d40" at={0} y={420} /><Line t="Charcoal grey." at={8} size={130} y={0} /></>], [180, 70, <><Swatch c="#14213d" at={0} y={420} /><Line t="Navy." at={8} size={150} y={0} /></>], [250, 80, <><Line t="Which one is yours?" at={0} size={110} y={-60} /><Line t={CTA} at={20} size={44} y={200} weight={500} color="#bbb" /></>]] },
  "V2-height": { frames: 330, beats: [[0, 100, <Line t="Tall?" at={0} size={200} />], [100, 100, <Line t="Or somewhere in between?" at={0} size={110} />], [200, 130, <><Line t="Tell us your height." at={0} size={104} y={-80} /><Line t="So we order the sizes people actually need." at={18} size={46} y={150} weight={500} color="#bbb" /></>]] },
  "V3-priority": { frames: 360, beats: [[0, 110, <><Line t="Moroccan hooded djellabas." at={0} size={104} y={-60} /></>], [110, 100, <Line t="Coming this winter." at={0} size={110} />], [210, 150, <><Line t="Priority access." at={0} size={110} y={-80} /><Line t="Exclusive introductory pricing." at={14} size={56} y={110} weight={500} color={GOLD} /><Line t={CTA} at={30} size={44} y={230} weight={500} color="#bbb" /></>]] },
  "V4-ask": { frames: 330, beats: [[0, 80, <Line t="Most brands guess." at={0} size={120} />], [80, 90, <Line t="We would rather ask." at={0} size={120} />], [170, 80, <Line t="Colour. Size. Height." at={0} size={110} />], [250, 80, <><Line t="Then we order." at={0} size={130} y={-40} /><Line t={CTA} at={20} size={44} y={190} weight={500} color="#bbb" /></>]] },
  "V5-steps": { frames: 360, beats: [[0, 100, <><Line t="1" at={0} size={220} y={-160} color={GOLD} /><Line t="Choose your colour." at={6} size={96} y={100} /></>], [100, 100, <><Line t="2" at={0} size={220} y={-160} color={GOLD} /><Line t="Tell us your size and height." at={6} size={88} y={100} /></>], [200, 160, <><Line t="3" at={0} size={220} y={-160} color={GOLD} /><Line t="Hear from us first." at={6} size={96} y={100} /><Line t={CTA} at={30} size={44} y={250} weight={500} color="#bbb" /></>]] },
};
const VideoComp = ({ beats }) => <Frame>{beats.map(([from, d, el], i) => <Sequence key={i} from={from} durationInFrames={d}>{el}</Sequence>)}<Mark /></Frame>;

const Static = ({ children }) => <Frame><div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", textAlign: "center", padding: "0 80px", gap: 36 }}>{children}</div><Mark /></Frame>;
const H = ({ t, s = 120, c = "#fff", w = 800 }) => <div style={{ fontSize: s, fontWeight: w, letterSpacing: "-0.04em", lineHeight: 1.02, color: c }}>{t}</div>;
const Dot = ({ c }) => <div style={{ width: 150, height: 150, borderRadius: 75, background: c, border: "2px solid rgba(255,255,255,0.35)" }} />;
const STORIES = {
  "S1-coming": <Static><H t="Something is coming this winter." s={118} /></Static>,
  "S2-colours": <Static><H t="Moroccan hooded djellabas" s={84} /><div style={{ display: "flex", gap: 40, margin: "30px 0" }}><Dot c="#0a0a0a" /><Dot c="#3a3d40" /><Dot c="#14213d" /></div><H t="Black. Charcoal grey. Navy." s={60} w={600} c="#ccc" /></Static>,
  "S3-poll": <Static><H t="Which colour is yours?" s={110} /><H t="Black  /  Charcoal  /  Navy" s={50} w={500} c={GOLD} /><H t="(add a poll sticker here)" s={34} w={400} c="#777" /></Static>,
  "S4-height": <Static><H t="What is your height?" s={110} /><H t="So we order the right sizes." s={52} w={500} c="#ccc" /><H t="(add a quick-reply sticker here)" s={34} w={400} c="#777" /></Static>,
  "S5-priority": <Static><H t="Be first." s={170} /><H t="Priority access and exclusive introductory pricing." s={58} w={500} c={GOLD} /><H t="(add a link sticker here)" s={34} w={400} c="#777" /></Static>,
  "S6-free": <Static><H t="Free to register." s={120} /><H t="No payment. No obligation." s={66} w={500} c="#ccc" /><H t="(add a link sticker here)" s={34} w={400} c="#777" /></Static>,
  "S7-behind": <Static><H t="Choosing what to make." s={110} /><H t="Your answers decide the order." s={56} w={500} c="#ccc" /><H t="(use your own footage behind this)" s={34} w={400} c="#777" /></Static>,
};
const SLIDE = (a, b, n, total) => <Frame><div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", justifyContent: "center", padding: "0 90px", gap: 30 }}><div style={{ color: GOLD, fontSize: 30, letterSpacing: "0.3em", fontWeight: 600 }}>{String(n).padStart(2, "0")} / {String(total).padStart(2, "0")}</div><div style={{ fontSize: 100, fontWeight: 800, letterSpacing: "-0.04em", lineHeight: 1.02 }}>{a}</div>{b && <div style={{ fontSize: 46, color: "#bbb", lineHeight: 1.3, fontWeight: 500 }}>{b}</div>}</div><div style={{ position: "absolute", left: 0, right: 0, bottom: 70, textAlign: "center", letterSpacing: "0.5em", fontSize: 28, fontWeight: 600, color: GOLD }}>YAQEEN</div></Frame>;
const CARS = {
  "A-colours": [["Which colour is yours?", "Our Moroccan hooded djellabas, in three colours."], ["Black.", "The classic."], ["Charcoal grey.", "Softer, still serious."], ["Navy.", "Deep and quiet."], ["Choose one. Add a second if you like.", "Your answers decide what we order."], ["Register for priority access.", "Exclusive introductory pricing. Free to register. No payment."]],
  "B-how": [["How the waiting list works.", "Three steps. Two minutes."], ["1. Tell us your colour.", "And a second choice if you have one."], ["2. Tell us your size and height.", "So we order what people actually need."], ["3. Hear from us first.", "Priority access before the public release."], ["No payment. No obligation.", "Registering reserves nothing and commits you to nothing."], ["Join the waiting list.", "Link in bio."]],
};
const Root = () => <>
  {Object.entries(VIDEOS).map(([id, v]) => <Composition key={id} id={id} component={() => <VideoComp beats={v.beats} />} durationInFrames={v.frames} fps={30} width={1080} height={1920} />)}
  {Object.entries(STORIES).map(([id, el]) => <Still key={id} id={id} component={() => el} width={1080} height={1920} />)}
  {Object.entries(CARS).flatMap(([k, sl]) => sl.map(([a, b], i) => <Still key={`${k}${i}`} id={`C${k}-${i + 1}`} component={() => SLIDE(a, b, i + 1, sl.length)} width={1080} height={1350} />))}
</>;
registerRoot(Root);
