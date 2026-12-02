/** Re-mounts on every navigation: a short fade so route changes feel continuous, with no JS and no layout shift. */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="route-in">{children}</div>;
}
