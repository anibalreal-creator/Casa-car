import { useEffect, useState } from "react";

const FALLBACK_IMAGE = "/placeholder-property.jpg";

function normalizeSources(src) {
  const values = Array.isArray(src) ? src : [src];
  const unique = values
    .map((value) => String(value || "").trim())
    .filter(Boolean)
    .filter((value, index, list) => list.indexOf(value) === index);

  return unique.length ? unique : [FALLBACK_IMAGE];
}

function cssImageUrl(src) {
  return `url("${String(src || FALLBACK_IMAGE).replace(/"/g, '\\"')}")`;
}

export default function SafeListingImage({
  src,
  alt = "Anuncio",
  style = {},
  imageStyle = {},
  className = "",
  children = null,
}) {
  const [sourceIndex, setSourceIndex] = useState(0);
  const sources = normalizeSources(src);
  const sourcesKey = sources.join("\n");
  const currentSrc = sources[sourceIndex] || FALLBACK_IMAGE;
  const showingFallback = currentSrc === FALLBACK_IMAGE;

  useEffect(() => {
    setSourceIndex(0);
  }, [sourcesKey]);

  function showNextSource() {
    setSourceIndex((index) => {
      if (index + 1 < sources.length) return index + 1;
      return sources[index] === FALLBACK_IMAGE ? index : sources.length;
    });
  }

  return (
    <div className={className} style={{ ...styles.frame, ...style }}>
      <div
        aria-hidden="true"
        style={{
          ...styles.blurBackground,
          backgroundImage: cssImageUrl(currentSrc),
        }}
      />
      <div aria-hidden="true" style={styles.softOverlay} />
      <img
        src={currentSrc}
        alt={alt}
        style={{ ...styles.image, ...imageStyle }}
        onError={showNextSource}
      />
      {showingFallback ? <span style={styles.noImageLabel}>Sin foto disponible</span> : null}
      {children}
    </div>
  );
}

const styles = {
  frame: {
    position: "relative",
    overflow: "hidden",
    width: "100%",
    maxWidth: "100%",
    minWidth: 0,
    boxSizing: "border-box",
    background: "#e8eef7",
    isolation: "isolate",
  },
  blurBackground: {
    position: "absolute",
    inset: 0,
    zIndex: 0,
    backgroundSize: "cover",
    backgroundPosition: "center center",
    filter: "blur(18px)",
    transform: "scale(1.16)",
    opacity: 0.46,
  },
  softOverlay: {
    position: "absolute",
    inset: 0,
    zIndex: 0,
    background:
      "linear-gradient(135deg, rgba(248,250,252,.88), rgba(226,232,240,.48))",
  },
  image: {
    position: "absolute",
    inset: 0,
    zIndex: 1,
    width: "100%",
    height: "100%",
    maxWidth: "100%",
    maxHeight: "100%",
    objectFit: "contain",
    objectPosition: "center center",
    display: "block",
  },
  noImageLabel: {
    position: "absolute",
    inset: 0,
    zIndex: 2,
    display: "grid",
    placeItems: "center",
    color: "#64748b",
    fontSize: 14,
    fontWeight: 800,
    textAlign: "center",
    pointerEvents: "none",
  },
};
