import { Fragment } from "react";

/** Keeps hyphenated words whole ("Ad-Daffa" never wraps as "Ad-" / "Daffa"). Everything else wraps normally. */
export function Nb({ text }: { text: string }) {
  return (
    <>
      {text.split(" ").map((w, i) => (
        <Fragment key={i}>
          {i > 0 && " "}
          {w.includes("-") ? <span className="whitespace-nowrap">{w}</span> : w}
        </Fragment>
      ))}
    </>
  );
}
