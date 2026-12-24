import { useState, useCallback, useEffect } from "react";
import { AttentionData, WordPrediction } from "../types";
import { getMaskedPredictions } from "../services/modelService";

// Helper function to check if a token is a special token that should not be masked
const isSpecialToken = (tokenText: string): boolean => {
  // Handle BERT special tokens
  if (tokenText === '[CLS]' || tokenText === '[SEP]' || tokenText === '[PAD]' || 
      tokenText === '[UNK]' || tokenText === '[MASK]') {
    return true;
  }
  
  // Handle RoBERTa special tokens - RoBERTa uses HTML-like notation
  if (tokenText === '<s>' || tokenText === '</s>' || tokenText === '<pad>' || 
      tokenText === '<unk>' || tokenText === '<mask>') {
    return true;
  }

  // Handle any other obvious special tokens used by transformers
  if (tokenText.startsWith('[') && tokenText.endsWith(']')) {
    // Any other token enclosed in square brackets is likely a special token
    return true;
  }
  
  if (tokenText.startsWith('<') && tokenText.endsWith('>')) {
    // Any other token enclosed in angle brackets is likely a special token
    return true;
  }
  
  // The "Ġ" prefix in RoBERTa indicates the start of a word, not a special token
  // So we don't classify words starting with Ġ as special tokens
  
  return false;
};

/**
 * token interaction hook
 * responsible for managing token selection, masking and prediction
 */
export const useTokenInteraction = (
  currentData: AttentionData,
  // Tokens the charts currently show. Charts report positions in this list, but selection
  // is stored as a position in the full sentence so hiding tokens cannot shift it.
  visibleTokens: { originalIndex: number }[]
) => {
  // states
  const [selectedOriginalIndex, setSelectedOriginalIndex] = useState<number | null>(null);
  const [maskedTokenIndex, setMaskedTokenIndex] = useState<number | null>(null);
  const [selectedPrediction, setSelectedPrediction] = useState<string | null>(null);
  const [predictionResults, setPredictionResults] = useState<WordPrediction[] | null>(null);
  const [isLoadingPredictions, setIsLoadingPredictions] = useState(false);
  const [currentModelId, setCurrentModelId] = useState<string>("bert-base-uncased");

  // reset all states
  const resetTokenInteractions = useCallback(() => {
    setSelectedOriginalIndex(null);
    setMaskedTokenIndex(null);
    setSelectedPrediction(null);
    setPredictionResults(null);
  }, []);

  // handle word masking
  const handleMaskWord = useCallback(
    async (tokenIndex: number, modelId: string, sentence: string) => {
      // Not allowed to mask if currentData or tokens are missing
      if (!currentData?.tokens || !currentData.tokens[tokenIndex]) {
        return;
      }
      
      // Not allowed to mask special tokens
      const tokenText = currentData.tokens[tokenIndex].text;
      if (isSpecialToken(tokenText)) {
        return;
      }

      // Toggle the masked state
      if (maskedTokenIndex === tokenIndex) {
        // Unmasking
        setMaskedTokenIndex(null);
        setPredictionResults(null);
        setSelectedPrediction(null);
        return;
      }

      // Set masking
      setMaskedTokenIndex(tokenIndex);
      setPredictionResults(null);
      setSelectedPrediction(null);
      setCurrentModelId(modelId);

      setIsLoadingPredictions(true);
      try {
        setPredictionResults(await getMaskedPredictions(sentence, tokenIndex, modelId));
      } catch (error) {
        console.error("Error getting predictions:", error);
        setPredictionResults([]);
      } finally {
        setIsLoadingPredictions(false);
      }
    },
    [currentData?.tokens, maskedTokenIndex]
  );

  // handle word prediction selection
  const handleSelectPrediction = useCallback((word: string) => {
    setSelectedPrediction((prev) => (prev === word ? null : word));
  }, []);

  // listen to the global token selection event
  useEffect(() => {
    const handleTokenSelection = (e: Event) => {
      const customEvent = e as CustomEvent;
      if (customEvent.detail && "tokenIndex" in customEvent.detail) {
        const tokenIndex: number | null = customEvent.detail.tokenIndex;
        setSelectedOriginalIndex(
          tokenIndex === null ? null : visibleTokens[tokenIndex]?.originalIndex ?? null
        );
      }
    };

    window.addEventListener("token-selection-change", handleTokenSelection);

    return () => {
      window.removeEventListener("token-selection-change", handleTokenSelection);
    };
  }, [visibleTokens]);

  // Position of the selected token among the visible tokens, or null while it is hidden
  const visibleIndex = visibleTokens.findIndex(
    (token) => token.originalIndex === selectedOriginalIndex
  );
  const selectedTokenIndex = visibleIndex === -1 ? null : visibleIndex;

  return {
    // states
    selectedTokenIndex,
    maskedTokenIndex,
    selectedPrediction,
    maskPredictions: predictionResults,
    isLoadingPredictions,
    currentModelId,

    // operation functions
    handleMaskWord,
    handleSelectPrediction,
    resetTokenInteractions,
    setCurrentModelId,
  };
};
