import React, { useLayoutEffect, useRef, useState } from "react";

interface ResponsiveWidthProps {
  maxWidth: number;
  children: (width: number) => React.ReactNode;
}

/**
 * Measures the space available and passes it to a chart, so charts redraw when the
 * window changes size. A chart that needs more room scrolls inside this box.
 */
const ResponsiveWidth: React.FC<ResponsiveWidthProps> = ({ maxWidth, children }) => {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;

    const measure = () => setWidth(Math.min(maxWidth, Math.floor(element.clientWidth)));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [maxWidth]);

  return (
    <div ref={ref} className="w-full min-w-0 overflow-x-auto">
      {width > 0 && <div className="mx-auto w-fit">{children(width)}</div>}
    </div>
  );
};

export default ResponsiveWidth;
