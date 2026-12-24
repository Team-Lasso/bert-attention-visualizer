import { useCallback, useEffect, useState } from "react";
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
    setCurrentModelId,
    currentSentence,
    visualizationMethod,
    reloadWithVisualizationMethod,
    handleSentenceSubmit: submitSentence
  } = datasetManager;

  // Load the model selection hook
  const modelSelection = useModelSelection();
  const { selectedModelId, handleLoadModel: loadModel } = modelSelection;

  // When model changes, update the current model ID in the dataset manager
  useEffect(() => {
    setCurrentModelId(selectedModelId);
  }, [selectedModelId, setCurrentModelId]);

  // Load the token interaction hook
  const tokenInteraction = useTokenInteraction(currentData);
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

  // Load the visualization control hook
  const visualizationControls = useVisualizationControls(currentData);
  const { resetViewState } = visualizationControls;

  // Load the attention comparison hook
  const attentionComparison = useAttentionComparison();
  const { isComparing, exitComparison, startComparison } = attentionComparison;

  // Handle visualization method change
  const handleVisualizationMethodChange = useCallback(
    (method: VisualizationMethod) => {
      if (method !== visualizationMethod) {
        reloadWithVisualizationMethod(method);
      }
    },
    [visualizationMethod, reloadWithVisualizationMethod]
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
    });
  }, [loadModel, resetTokenInteractions, resetViewState, isComparing, exitComparison]);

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

      maskWord(tokenIndex, selectedModelId, currentSentence);
    },
    [maskWord, selectedModelId, currentSentence, isComparing, exitComparison]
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
      selectedModelId,
      visualizationMethod
    );
  }, [
    maskedTokenIndex,
    selectedPrediction,
    currentSentence,
    startComparison,
    selectedModelId,
    visualizationMethod
  ]);

  // Calculate the attention data of the selected token
  const wordAttentionData = visualizationControls.getWordAttentionData(
    tokenInteraction.selectedTokenIndex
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
