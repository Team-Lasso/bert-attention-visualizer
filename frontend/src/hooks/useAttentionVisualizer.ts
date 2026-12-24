import { useCallback, useEffect, useMemo, useState } from "react";
import { SampleData } from "../types";
import { useModelSelection } from "./useModelSelection";
import { useDatasetManager } from "./useDatasetManager";
import { useTokenInteraction } from "./useTokenInteraction";
import { useVisualizationControls } from "./useVisualizationControls";
import { useAttentionComparison } from "./useAttentionComparison";
import { VisualizationMethod } from "../components/visualization/VisualizationMethodSelector";

/**
 * Main hook that integrates other hooks to provide complete attention visualization functionality
 */
const useAttentionVisualizer = (initialDatasets: SampleData[]) => {
  // Load the dataset manager hook
  const datasetManager = useDatasetManager(initialDatasets);
  const {
    currentData,
    currentModelId: dataModelId, // model that produced the data on screen
    currentSentence,
    visualizationMethod,
    reloadWithVisualizationMethod,
    handleSentenceSubmit: submitSentence
  } = datasetManager;

  // Load the model selection hook
  const modelSelection = useModelSelection();
  const { selectedModelId, handleLoadModel: loadModel } = modelSelection;

  // Load the visualization control hook
  const visualizationControls = useVisualizationControls(currentData);
  const { resetViewState, filteredTokens } = visualizationControls;

  // Load the attention comparison hook
  const attentionComparison = useAttentionComparison();
  const { isComparing, exitComparison, startComparison, comparisonData } = attentionComparison;
  const comparedBefore = isComparing ? comparisonData.before : null;

  // Load the token interaction hook. The before/after view always shows every token.
  const visibleTokens = useMemo(
    () => comparedBefore
      ? comparedBefore.tokens.map((_, originalIndex) => ({ originalIndex }))
      : filteredTokens,
    [comparedBefore, filteredTokens]
  );
  const tokenInteraction = useTokenInteraction(currentData, visibleTokens);
  const {
    setCurrentModelId: setInteractionModelId,
    resetTokenInteractions,
    handleMaskWord: maskWord,
    maskedTokenIndex,
    selectedPrediction
  } = tokenInteraction;

  // When model changes, update the token interaction hook's model ID
  useEffect(() => {
    setInteractionModelId(selectedModelId);
  }, [selectedModelId, setInteractionModelId]);

  // Handle visualization method change
  const handleVisualizationMethodChange = useCallback(
    (method: VisualizationMethod) => {
      if (method !== visualizationMethod) {
        reloadWithVisualizationMethod(method);
        // Keep an open before/after comparison on the same method
        if (isComparing && comparisonData.wordIndex !== null && comparisonData.replacementWord) {
          startComparison(
            currentSentence,
            comparisonData.wordIndex,
            comparisonData.replacementWord,
            dataModelId,
            method
          );
        }
      }
    },
    [
      visualizationMethod,
      reloadWithVisualizationMethod,
      isComparing,
      comparisonData,
      startComparison,
      currentSentence,
      dataModelId
    ]
  );

  // Handle the reset operation after the model is loaded
  const handleLoadModel = useCallback(() => {
    loadModel(() => {
      // Reset the token interaction and visualization control state
      resetTokenInteractions();
      resetViewState();
      // Also exit comparison mode if active
      if (isComparing) {
        exitComparison();
      }
      // Analyze the current sentence again so the charts match the new model
      if (currentSentence) {
        submitSentence(currentSentence, resetTokenInteractions, selectedModelId, visualizationMethod);
      }
    });
  }, [
    loadModel,
    resetTokenInteractions,
    resetViewState,
    isComparing,
    exitComparison,
    submitSentence,
    currentSentence,
    selectedModelId,
    visualizationMethod
  ]);

  // Handle the sentence submission - now passes modelId and visualization method
  const handleSentenceSubmit = useCallback(
    (sentence: string) => {
      if (!sentence.trim()) return;

      // Exit comparison mode if active
      if (isComparing) {
        exitComparison();
      }

      // Use the currently selected model for processing
      submitSentence(
        sentence,
        () => resetTokenInteractions(),
        selectedModelId,
        visualizationMethod
      );
    },
    [
      submitSentence,
      resetTokenInteractions,
      selectedModelId,
      isComparing,
      exitComparison,
      visualizationMethod
    ]
  );

  // Handle the mask word operation - now passes modelId
  const handleMaskWord = useCallback(
    (tokenIndex: number) => {
      // Exit comparison mode if active
      if (isComparing) {
        exitComparison();
      }

      maskWord(tokenIndex, dataModelId, currentSentence);
    },
    [maskWord, dataModelId, currentSentence, isComparing, exitComparison]
  );

  // Handle the view attention comparison operation
  const handleViewAttentionComparison = useCallback(() => {
    if (!maskedTokenIndex || !selectedPrediction) {
      return;
    }

    // Get the original text being analyzed
    const text = currentSentence || '';
    if (!text) return;

    // Start the comparison with the selected prediction
    startComparison(
      text,
      maskedTokenIndex,
      selectedPrediction,
      dataModelId,
      visualizationMethod
    );
  }, [
    maskedTokenIndex,
    selectedPrediction,
    currentSentence,
    startComparison,
    dataModelId,
    visualizationMethod
  ]);

  // Calculate the attention data of the selected token
  const wordAttentionData = visualizationControls.getWordAttentionData(
    tokenInteraction.selectedTokenIndex
  );

  // Masking works on positions in the full sentence, even while some tokens are hidden
  const maskableTokens = useMemo(
    () => filteredTokens.map(({ text, originalIndex }) => ({ text, index: originalIndex })),
    [filteredTokens]
  );

  // Add state for layer-head summary view
  const [showLayerHeadSummary, setShowLayerHeadSummary] = useState(false);

  // Function to toggle the layer-head summary view
  const toggleLayerHeadSummary = useCallback(() => {
    setShowLayerHeadSummary(prev => !prev);
  }, []);

  return {
    // dataset manager
    ...datasetManager,

    // model selection
    ...modelSelection,

    // token interaction
    ...tokenInteraction,

    // Override the handle mask word with our version that includes model ID
    handleMaskWord,

    // visualization control
    ...visualizationControls,

    // attention comparison
    ...attentionComparison,
    handleViewAttentionComparison,

    // visualization method handling
    visualizationMethod,
    handleVisualizationMethodChange,

    // combine the functionality and calculation properties
    currentModel: modelSelection.currentModel,
    wordAttentionData,
    dataModelId,
    maskableTokens,
    tokensWithIndex: visualizationControls.filteredTokens,
    handleLoadModel,
    handleSentenceSubmit,
    currentSentence,

    // Add layer-head summary related state and functions
    showLayerHeadSummary,
    toggleLayerHeadSummary,

    // Add average attention related state and functions
    showAverageAttention: visualizationControls.showAverageAttention,
    toggleAverageAttention: visualizationControls.toggleAverageAttention,

    // Access to the attention data for current view (normal or averaged)
    attentionDataForCurrentView: visualizationControls.attentionDataForCurrentView,

    // Special token hiding feature
    hideSpecialTokens: visualizationControls.hideSpecialTokens,
    toggleHideSpecialTokens: visualizationControls.toggleHideSpecialTokens,
  };
};

export default useAttentionVisualizer;
