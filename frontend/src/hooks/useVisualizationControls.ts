import { useState, useCallback, useMemo } from "react";
import { AttentionData, WordAttentionData } from "../types";

/**
 * Calculates the average attention values for a specific layer across all heads
 */
const calculateAverageAttentionForLayer = (attentionData: AttentionData, layerIndex: number): number[][] => {
  if (!attentionData?.layers?.length || layerIndex >= attentionData.layers.length) return [];

  const layer = attentionData.layers[layerIndex];
  const headCount = layer.heads.length;
  const tokenCount = attentionData.tokens.length;

  // Initialize empty matrix for the average attention
  const averageAttention: number[][] = Array(tokenCount)
    .fill(null)
    .map(() => Array(tokenCount).fill(0));

  // Skip if no heads
  if (headCount === 0) return averageAttention;

  // Calculate average across all heads for this layer
  for (let headIdx = 0; headIdx < headCount; headIdx++) {
    const head = layer.heads[headIdx];

    // For each position in the attention matrix
    for (let i = 0; i < tokenCount; i++) {
      for (let j = 0; j < tokenCount; j++) {
        // Add to the sum (handle missing data)
        const attentionValue = head.attention[i]?.[j] || 0;
        averageAttention[i][j] += attentionValue / headCount;
      }
    }
  }

  return averageAttention;
};

/**
 * visualization control hook
 * responsible for managing visualization views, layers and attention heads
 */
export const useVisualizationControls = (currentData: AttentionData) => {
  // states
  const [selectedLayer, setSelectedLayer] = useState(0);
  const [selectedHead, setSelectedHead] = useState(0);
  const [activeView, setActiveView] = useState<"matrix" | "parallel">("parallel");
  const [showAverageAttention, setShowAverageAttention] = useState(false);
  const [tokenVisibility, setTokenVisibility] = useState({
    // Special tokens
    cls: true, // [CLS] for BERT/DistilBERT/TinyBERT
    sep: true, // [SEP] for BERT/DistilBERT/TinyBERT
    s_token: true, // <s> for RoBERTa
    _s_token: true, // </s> for RoBERTa
    pad: true, // padding tokens for all models
    
    // Punctuation
    period: true, // periods (.)
    comma: true, // commas (,)
    exclamation: true, // exclamation marks (!)
    question: true, // question marks (?)
    semicolon: true, // semicolons (;)
    colon: true, // colons (:)
    apostrophe: true, // apostrophes (')
    quote: true, // quotation marks (" ")
    parentheses: true, // parentheses (( ))
    dash: true, // dashes (—)
    hyphen: true, // hyphens (-)
    ellipsis: true, // ellipses (...)
  });

  // Get the current layer data safely
  const hasLayers = currentData?.layers && currentData.layers.length > 0;

  // get the current layer data - safely handle missing data
  const currentLayerData = hasLayers
    ? currentData.layers[Math.min(selectedLayer, currentData.layers.length - 1)]
    : undefined;

  // get the current head data - safely handle missing data
  const hasHeads = currentLayerData?.heads && currentLayerData.heads.length > 0;
  const currentHeadData = hasHeads
    ? currentLayerData.heads[Math.min(selectedHead, currentLayerData.heads.length - 1)]
    : undefined;

  // Calculate average attention for the current layer when needed
  const averageAttentionForCurrentLayer = useMemo(() => {
    if (!showAverageAttention || !currentData) return null;
    return calculateAverageAttentionForLayer(currentData, selectedLayer);
  }, [showAverageAttention, currentData, selectedLayer]);

  // Get the appropriate attention data for the current view mode
  const attentionDataForCurrentView = useMemo(() => {
    if (showAverageAttention && averageAttentionForCurrentLayer) {
      return {
        headIndex: -1, // Use -1 to indicate this is averaged data
        attention: averageAttentionForCurrentLayer,
      };
    } else if (currentHeadData) {
      return {
        ...currentHeadData,
        headIndex: selectedHead
      };
    } else {
      // Return a fallback with empty data but valid structure
      return {
        headIndex: selectedHead,
        attention: []
      };
    }
  }, [showAverageAttention, averageAttentionForCurrentLayer, currentHeadData, selectedHead]);

  // view switch function - renamed to match its exported name
  const switchView = useCallback((view: "matrix" | "parallel") => {
    setActiveView(view);
  }, []);

  // toggle average attention view
  const toggleAverageAttention = useCallback(() => {
    setShowAverageAttention((prev) => !prev);
  }, []);

  // Replace single toggle with individual toggle functions
  const toggleTokenVisibility = useCallback((tokenType: keyof typeof tokenVisibility) => {
    setTokenVisibility(prev => ({
      ...prev,
      [tokenType]: !prev[tokenType]
    }));
  }, []);

  // For backward compatibility with existing code
  const hideSpecialTokens = useMemo(() => {
    return !tokenVisibility.cls || !tokenVisibility.sep || 
           !tokenVisibility.s_token || !tokenVisibility._s_token || 
           !tokenVisibility.period || !tokenVisibility.pad;
  }, [tokenVisibility]);

  // Filter out special tokens based on tokenVisibility settings
  const filteredTokens = useMemo(() => {
    if (!currentData?.tokens) {
      return [];
    }

    return currentData.tokens
      .map((token, originalIndex) => ({ ...token, originalIndex }))
      .filter((token) => {
        const text = token.text;
        
        // Check special tokens against visibility settings
        if ((text === "[CLS]") && !tokenVisibility.cls) return false;
        if ((text === "[SEP]") && !tokenVisibility.sep) return false;
        if ((text === "<s>") && !tokenVisibility.s_token) return false;
        if ((text === "</s>") && !tokenVisibility._s_token) return false;
        if ((text === "[PAD]" || text === "<pad>") && !tokenVisibility.pad) return false;
        
        // Check punctuation against visibility settings
        // Only filter standalone punctuation tokens
        if (text === "." && !tokenVisibility.period) return false;
        if (text === "," && !tokenVisibility.comma) return false;
        if (text === "!" && !tokenVisibility.exclamation) return false;
        if (text === "?" && !tokenVisibility.question) return false;
        if (text === ";" && !tokenVisibility.semicolon) return false;
        if (text === ":" && !tokenVisibility.colon) return false;
        if (text === "'" && !tokenVisibility.apostrophe) return false;
        if ((text === "\"" || text === "\"") && !tokenVisibility.quote) return false;
        if ((text === "(" || text === ")") && !tokenVisibility.parentheses) return false;
        if (text === "—" && !tokenVisibility.dash) return false;
        if (text === "-" && !tokenVisibility.hyphen) return false;
        if (text === "..." && !tokenVisibility.ellipsis) return false;
        
        return true;
      })
      .map((token, index) => ({
        ...token,
        index, // position among the visible tokens; originalIndex is the position in the full sentence
      }));
  }, [currentData?.tokens, tokenVisibility]);

  // Get filtered attention matrix based on filtered tokens
  const filteredAttentionData = useMemo(() => {
    if (!currentData?.tokens || filteredTokens.length === currentData.tokens.length) {
      return attentionDataForCurrentView;
    }

    const keepIndices = filteredTokens.map(token => token.originalIndex);
    return {
      ...attentionDataForCurrentView,
      attention: keepIndices
        .filter(source => attentionDataForCurrentView.attention[source])
        .map(source => keepIndices.map(target => attentionDataForCurrentView.attention[source][target] || 0))
    };
  }, [attentionDataForCurrentView, currentData?.tokens, filteredTokens]);

  // calculate the attention data of the selected token (index among the visible tokens)
  const getWordAttentionData = useCallback(
    (selectedTokenIndex: number | null): WordAttentionData => {
      const values = selectedTokenIndex === null
        ? undefined
        : filteredAttentionData.attention[selectedTokenIndex];
      if (selectedTokenIndex === null || !values || !filteredTokens[selectedTokenIndex]) {
        return { sourceWord: "", targetWords: [], attentionValues: [] };
      }

      // Rescale so the visible tokens add up to 100%
      const row = filteredTokens.map((_, index) => values[index] || 0);
      const sum = row.reduce((total, value) => total + value, 0);
      return {
        sourceWord: filteredTokens[selectedTokenIndex].text,
        targetWords: filteredTokens.map(token => token.text),
        attentionValues: row.map(value => (sum > 0 ? value / sum : 0)),
      };
    },
    [filteredTokens, filteredAttentionData]
  );

  // Reset view state function
  const resetViewState = useCallback(() => {
    setSelectedLayer(0);
    setSelectedHead(0);
    setActiveView("parallel");
    setShowAverageAttention(false);
    // Reset token visibility to show all tokens
    setTokenVisibility({
      cls: true,
      sep: true,
      s_token: true,
      _s_token: true,
      period: true,
      pad: true,
      comma: true,
      exclamation: true,
      question: true,
      semicolon: true,
      colon: true,
      apostrophe: true,
      quote: true,
      parentheses: true,
      dash: true,
      hyphen: true,
      ellipsis: true,
    });
  }, []);

  return {
    // states
    selectedLayer,
    selectedHead,
    activeView,
    currentLayerData,
    currentHeadData,
    showAverageAttention,
    tokenVisibility,
    hideSpecialTokens,
    attentionDataForCurrentView: filteredAttentionData,
    filteredTokens,

    // operation functions
    setSelectedLayer,
    setSelectedHead,
    switchView,
    toggleAverageAttention,
    toggleTokenVisibility,
    toggleHideSpecialTokens: () => {
      // For backward compatibility, toggle all token types at once
      const allHidden = (!tokenVisibility.cls && !tokenVisibility.sep) ||
                        (!tokenVisibility.s_token && !tokenVisibility._s_token);
      
      setTokenVisibility({
        cls: allHidden,
        sep: allHidden,
        s_token: allHidden,
        _s_token: allHidden,
        period: allHidden,
        pad: allHidden,
        comma: allHidden,
        exclamation: allHidden,
        question: allHidden,
        semicolon: allHidden,
        colon: allHidden,
        apostrophe: allHidden,
        quote: allHidden,
        parentheses: allHidden,
        dash: allHidden,
        hyphen: allHidden,
        ellipsis: allHidden,
      });
    },
    getWordAttentionData,
    resetViewState,
  };
};
