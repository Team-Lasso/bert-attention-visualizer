import React, { useEffect, useRef } from 'react';
import * as d3 from 'd3';
import { AttentionHead, Token } from '../types';
import { readableTextColor } from '../utils/chart';

interface AttentionMatrixProps {
  tokens: Token[];
  head: AttentionHead;
  width: number;
  selectedTokenIndex: number | null;
  showPercentages?: boolean;
}

/**
 * Normalizes attention values to sum to 1 (100%) for each row
 */
const normalizeAttentionValues = (attentionMatrix: number[][]): number[][] => {

  const normalized = attentionMatrix.map(row => {
    const sum = row.reduce((acc, val) => acc + val, 0);
    // If sum is 0, avoid division by zero
    if (sum === 0) return row.map(() => 0);
    // Normalize each value so the row sums to 1 (100%)
    return row.map(val => val / sum);
  });


  return normalized;
};

// Helper function to ensure percentages sum to 100%
const formatPercentagesWithCorrectSum = (row: number[]): string[] => {
  // A little extra logging to see what's happening

  // Step 1: Calculate the exact percentages
  const exactPercentages = row.map(val => val * 100);

  // Step 2: Floor all values to get the integer part
  const flooredValues = exactPercentages.map(val => Math.floor(val));

  // Step 3: Calculate how much we're off by due to rounding
  const totalFloored = flooredValues.reduce((sum, val) => sum + val, 0);
  const remainingPercent = 100 - totalFloored;

  // Log the calculation

  // Step 4: Get the decimal parts to determine which values to round up
  const decimalParts = exactPercentages.map((val, i) => ({
    index: i,
    decimal: val - flooredValues[i]
  }));

  // Step 5: Sort by decimal part to distribute the remaining percentage
  decimalParts.sort((a, b) => b.decimal - a.decimal);

  // Step 6: Create the final percentages
  const finalPercentages = [...flooredValues];
  for (let i = 0; i < remainingPercent; i++) {
    if (i < decimalParts.length) {
      finalPercentages[decimalParts[i].index]++;
    }
  }

  // Step 7: Format as percentage strings
  return finalPercentages.map(val => `${val}%`);
};

const AttentionMatrix: React.FC<AttentionMatrixProps> = ({
  tokens,
  head,
  width,
  selectedTokenIndex,
  showPercentages = true
}) => {
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (!svgRef.current) return;

    const svg = d3.select(svgRef.current);
    svg.selectAll("*").remove();

    // IMPORTANT: Check if we have a mismatch between tokens and attention matrix size
    // This could happen if the backend includes special tokens that aren't shown in the UI
    const matrixSize = head.attention[0]?.length || 0;

    if (matrixSize !== tokens.length) {
      console.warn(`Attention matrix size mismatch: matrix has ${matrixSize} values but we have ${tokens.length} tokens`);
    }

    const tokenCount = tokens.length;

    // Fit the grid to the available width, but keep every cell big enough to read.
    // Long sentences on narrow screens end up wider than the screen and scroll sideways.
    const compact = width < 600;
    const margin = { top: 120, right: 60, bottom: 60, left: compact ? 105 : 130 };
    const cellSize = Math.max(24, Math.min(56, (width - margin.left - margin.right) / Math.max(tokenCount, 1)));
    const gridSize = cellSize * tokenCount;
    const calculatedWidth = Math.max(300, margin.left + gridSize + margin.right);
    const calculatedHeight = margin.top + gridSize + margin.bottom;

    svg.attr("width", calculatedWidth)
      .attr("height", calculatedHeight);

    // Normalize the attention matrix so each row sums to 100%
    const normalizedAttention = normalizeAttentionValues(head.attention);

    // Function to safely access attention values, preventing out-of-bounds errors
    const getSafeAttentionValue = (sourceIdx: number, targetIdx: number): number => {
      if (sourceIdx < normalizedAttention.length &&
        normalizedAttention[sourceIdx] &&
        targetIdx < normalizedAttention[sourceIdx].length) {
        return normalizedAttention[sourceIdx][targetIdx];
      }
      return 0; // Default to 0 for out-of-bounds indices
    };

    // Create main visualization group
    const g = svg
      .append("g")
      .attr("transform", `translate(${margin.left},${margin.top})`);


    // Color scale for attention weights
    const colorScale = d3.scaleSequential(d3.interpolateBlues)
      .domain([0, d3.max(normalizedAttention.flat()) || 1]);

    const fontSize = Math.min(13, cellSize / 2.7);
    const labelFontSize = 12;

    // Create the heatmap cells with animation
    for (let i = 0; i < tokenCount; i++) {
      const sourceToken = tokens[i];
      // Pre-calculate all percentages for this row to ensure they sum to 100%
      // Safely get row values, avoiding out-of-bounds issues
      const visibleRowValues = Array(tokenCount).fill(0).map((_, j) => getSafeAttentionValue(i, j));

      // Re-normalize the visible row to ensure it sums to 1.0
      const sum = visibleRowValues.reduce((acc, val) => acc + val, 0);
      const normalizedVisibleRow = sum > 0
        ? visibleRowValues.map(val => val / sum)
        : visibleRowValues;

      const rowPercentages = formatPercentagesWithCorrectSum(normalizedVisibleRow);

      for (let j = 0; j < tokenCount; j++) {
        const targetToken = tokens[j];
        // Use the pre-calculated percentage that ensures row sums to 100%
        const percentage = rowPercentages[j];

        // Calculate cell color - use the standard color scale for all cells
        const cellColor = colorScale(normalizedAttention[i][j]);

        // Add cell with transition
        const cell = g.append("rect")
          .attr("x", j * cellSize)
          .attr("y", i * cellSize)
          .attr("width", cellSize)
          .attr("height", cellSize)
          .attr("fill", "#f8fafc") // Start with light color
          .attr("stroke", "#fff")
          .attr("stroke-width", 1)
          .attr("rx", 2)
          .attr("ry", 2)
          .attr("class", "matrix-cell")
          .attr("data-source", i)
          .attr("data-target", j)
          .style("cursor", "pointer");

        // Animate fill color
        cell.transition()
          .duration(500)
          .delay((i + j) * 300 / tokenCount) // Stagger the animations
          .attr("fill", cellColor);

        // Add tooltip
        cell.append("title")
          .text(`${sourceToken.text} → ${targetToken.text}: ${percentage}`);

        // Add percentage text for all cells, adapting size for readability
        // Only show percentages if showPercentages is true
        if (showPercentages) {
          g.append("text")
            .attr("x", j * cellSize + cellSize / 2)
            .attr("y", i * cellSize + cellSize / 2)
            .attr("text-anchor", "middle")
            .attr("dominant-baseline", "central")
            .attr("font-size", `${fontSize}px`)
            .attr("font-weight", 500)
            .attr("fill", readableTextColor(cellColor))
            .style("pointer-events", "none") // Let clicks reach the cell underneath
            .attr("opacity", 0)
            .text(percentage)
            .transition()
            .duration(300)
            .delay((i + j) * 300 / tokenCount + 300) // Appear after cell coloring
            .attr("opacity", 1);
        }

        // Add click event to cells
        cell.on("click", () => {
          // Get row index (source token)
          const sourceIndex = i;
          // Create custom event for token selection
          const selectionEvent = new CustomEvent('token-selection-change', {
            detail: { tokenIndex: sourceIndex === selectedTokenIndex ? null : sourceIndex }
          });
          // Dispatch the event
          window.dispatchEvent(selectionEvent);
        });
      }
    }

    // Handle label display based on token count
    // Always show all labels regardless of token count

    // Add x-axis labels (target tokens) with better styling and highlight
    const xLabels = g.selectAll(".x-label")
      .data(tokens)
      .enter()
      .append("text")
      .attr("class", "x-label")
      .attr("x", (_, i) => i * cellSize + cellSize / 2)
      .attr("y", -8)
      .attr("text-anchor", "start") // Labels start at their column and lean right
      .attr("font-size", `${labelFontSize}px`)
      .attr("fill", (_, i) => i === selectedTokenIndex ? "#3b82f6" : "#475569")
      .attr("font-weight", (_, i) => i === selectedTokenIndex ? "bold" : "normal")
      .attr("transform", (_, i) => `rotate(-45, ${i * cellSize + cellSize / 2}, -8)`)
      .text(d => d.text)
      .style("cursor", "pointer");

    // Add tooltip for x-axis labels
    xLabels.append("title")
      .text(d => d.text);

    // Truncate long token texts for x-axis (with adjusted logic for angled text)
    xLabels.each(function () {
      const textElement = d3.select(this);
      let textLength = (textElement.node() as SVGTextElement).getComputedTextLength();
      let text = textElement.text();
      const maxWidth = 80;

      if (textLength > maxWidth && text.length > 3) {
        // Truncate text and add ellipsis if it's too long
        while (textLength > maxWidth && text.length > 3) {
          text = text.slice(0, -1);
          textElement.text(text + '...');
          textLength = (textElement.node() as SVGTextElement).getComputedTextLength();
        }
      }
    });

    // Add click event to x-axis labels
    xLabels.on("click", function (this: SVGTextElement, _event: Event, d: Token) {
      const index = tokens.findIndex(token => token === d);
      const selectionEvent = new CustomEvent('token-selection-change', {
        detail: { tokenIndex: index === selectedTokenIndex ? null : index }
      });
      window.dispatchEvent(selectionEvent);
    });

    // Add y-axis labels (source tokens) with better styling and highlight
    const yLabels = g.selectAll(".y-label")
      .data(tokens)
      .enter()
      .append("text")
      .attr("class", "y-label")
      .attr("x", -10) // Adjusted position
      .attr("y", (_, i) => i * cellSize + cellSize / 2)
      .attr("text-anchor", "end")
      .attr("dominant-baseline", "middle")
      .attr("font-size", `${labelFontSize}px`)
      .attr("fill", (_, i) => i === selectedTokenIndex ? "#3b82f6" : "#475569")
      .attr("font-weight", (_, i) => i === selectedTokenIndex ? "bold" : "normal")
      .attr("transform", (_, i) => `rotate(0, -10, ${i * cellSize + cellSize / 2})`) // Removed rotation for y-axis
      .text(d => d.text)
      .style("cursor", "pointer");

    // Add tooltip for y-axis labels
    yLabels.append("title")
      .text(d => d.text);

    // Truncate long token texts for y-axis
    yLabels.each(function () {
      const textElement = d3.select(this);
      let textLength = (textElement.node() as SVGTextElement).getComputedTextLength();
      let text = textElement.text();
      const maxWidth = margin.left - 35;

      if (textLength > maxWidth && text.length > 3) {
        // Truncate text and add ellipsis if it's too long
        while (textLength > maxWidth && text.length > 3) {
          text = text.slice(0, -1);
          textElement.text(text + '...');
          textLength = (textElement.node() as SVGTextElement).getComputedTextLength();
        }
      }
    });

    // Add click event to y-axis labels
    yLabels.on("click", function (this: SVGTextElement, _event: Event, d: Token) {
      const index = tokens.findIndex(token => token === d);
      const selectionEvent = new CustomEvent('token-selection-change', {
        detail: { tokenIndex: index === selectedTokenIndex ? null : index }
      });
      window.dispatchEvent(selectionEvent);
    });

    // Add axis titles
    svg.append("text")
      .attr("x", margin.left + gridSize / 2)
      .attr("y", margin.top + gridSize + 24)
      .attr("text-anchor", "middle")
      .attr("font-size", "13px")
      .attr("fill", "#64748b")
      .text("Target Tokens");

    svg.append("text")
      .attr("transform", "rotate(-90)")
      .attr("x", -(margin.top + gridSize / 2))
      .attr("y", 14)
      .attr("text-anchor", "middle")
      .attr("font-size", "13px")
      .attr("fill", "#64748b")
      .text("Source Tokens");

    const selectedToken = selectedTokenIndex === null ? undefined : tokens[selectedTokenIndex];
    svg.append("text")
      .attr("x", compact ? 0 : margin.left + gridSize / 2)
      .attr("y", margin.top + gridSize + 46)
      .attr("text-anchor", compact ? "start" : "middle")
      .attr("font-size", "12px")
      .attr("fill", selectedToken ? "#3b82f6" : "#64748b")
      .text(selectedToken
        ? `Selected: "${selectedToken.text}"`
        : "Click a token or cell to see where it attends");

    // Color legend, on its own row above the column labels
    const legendWidth = 90;
    const legendX = margin.left;
    const gradient = svg.append("defs").append("linearGradient").attr("id", "attention-gradient");
    gradient.append("stop").attr("offset", "0%").attr("stop-color", d3.interpolateBlues(0));
    gradient.append("stop").attr("offset", "100%").attr("stop-color", d3.interpolateBlues(1));

    svg.append("rect")
      .attr("x", legendX)
      .attr("y", 6)
      .attr("width", legendWidth)
      .attr("height", 12)
      .attr("rx", 2)
      .style("fill", "url(#attention-gradient)");
    svg.append("text")
      .attr("x", legendX - 6)
      .attr("y", 16)
      .attr("text-anchor", "end")
      .attr("font-size", "11px")
      .attr("fill", "#64748b")
      .text("Low attention");
    svg.append("text")
      .attr("x", legendX + legendWidth + 6)
      .attr("y", 16)
      .attr("font-size", "11px")
      .attr("fill", "#64748b")
      .text("High");

  }, [tokens, head, width, selectedTokenIndex, showPercentages]);

  return (
    <svg ref={svgRef} />
  );
};

export default AttentionMatrix;