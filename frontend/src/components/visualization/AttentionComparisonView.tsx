import React, { useMemo } from "react";
import { Grid, GitBranch, ArrowLeft } from "lucide-react";
import { AttentionData, WordAttentionData } from "../../types";
import AttentionMatrix from "../AttentionMatrix";
import ParallelView from "../ParallelView";
import WordAttentionBarChart from "../WordAttentionBarChart";
import ResponsiveWidth from "./ResponsiveWidth";
import { VisualizationMethod } from "./VisualizationMethodSelector";

interface AttentionComparisonViewProps {
    beforeData: AttentionData;
    afterData: AttentionData;
    selectedLayer: number;
    selectedHead: number;
    selectedTokenIndex: number | null;
    activeView: "matrix" | "parallel";
    replacementWord: string | null;
    onExitComparison: () => void;
    visualizationMethod?: VisualizationMethod;
}

const AttentionComparisonView: React.FC<AttentionComparisonViewProps> = ({
    beforeData,
    afterData,
    selectedLayer,
    selectedHead,
    selectedTokenIndex,
    activeView,
    replacementWord,
    onExitComparison,
    visualizationMethod = "raw"
}) => {
    // Determine if we're using an aggregate method
    const isAggregateMethod = visualizationMethod === "rollout" || visualizationMethod === "flow";

    // Helper function to get method display name
    const getMethodDisplayName = () => {
        switch (visualizationMethod) {
            case "rollout": return "Attention Rollout";
            case "flow": return "Attention Flow";
            default: return "Raw Attention";
        }
    };

    // Get the current head data for both before and after
    const beforeLayerData = beforeData?.layers?.[selectedLayer];
    const beforeHeadData = beforeLayerData?.heads?.[selectedHead];

    const afterLayerData = afterData?.layers?.[selectedLayer];
    const afterHeadData = afterLayerData?.heads?.[selectedHead];

    // Process tokens to add index property
    const beforeTokensWithIndex = useMemo(() => beforeData?.tokens?.map((token, index) => ({
        ...token,
        index,
    })) || [], [beforeData]);

    const afterTokensWithIndex = useMemo(() => afterData?.tokens?.map((token, index) => ({
        ...token,
        index,
    })) || [], [afterData]);

    // Extract complete sentences from tokens
    const getFullSentence = (tokens: Array<{ text: string }>) => {
        // Filter out special tokens like [CLS], [SEP], <s>, </s>, etc.
        const specialTokens = ["[CLS]", "[SEP]", "<s>", "</s>", "<pad>", "[PAD]"];
        const filteredTokens = tokens.filter(token => !specialTokens.includes(token.text));

        // For RoBERTa, remove 'Ġ' prefix from tokens
        const processedTokens = filteredTokens.map(token => {
            let text = token.text;
            if (text.startsWith('Ġ')) {
                text = text.substring(1);
            }
            return text;
        });

        // Join tokens, adding spaces where appropriate
        let sentence = '';
        processedTokens.forEach((text, i) => {
            // Don't add space before punctuation or if it's the first token
            const isPunctuation = /^[.,;:!?'"()[\]{}]+$/.test(text);
            if (i === 0 || isPunctuation) {
                sentence += text;
            } else {
                sentence += ' ' + text;
            }
        });

        return sentence;
    };

    const originalSentence = useMemo(() => getFullSentence(beforeData?.tokens || []), [beforeData]);
    const replacedSentence = useMemo(() => getFullSentence(afterData?.tokens || []), [afterData]);

    // Create word attention data for bar charts when a token is selected
    const beforeWordAttentionData: WordAttentionData | null = useMemo(() => {
        if (selectedTokenIndex === null || !beforeHeadData) return null;

        const sourceWord = beforeTokensWithIndex[selectedTokenIndex]?.text || "";
        const targetWords = beforeTokensWithIndex.map(token => token.text);
        const attentionValues = beforeHeadData?.attention?.[selectedTokenIndex] || [];

        return {
            sourceWord,
            targetWords,
            attentionValues
        };
    }, [selectedTokenIndex, beforeHeadData, beforeTokensWithIndex]);

    // Create word attention data for the "after" chart
    const afterWordAttentionData: WordAttentionData | null = useMemo(() => {
        if (selectedTokenIndex === null || !afterHeadData) return null;

        const sourceWord = afterTokensWithIndex[selectedTokenIndex]?.text || "";
        const targetWords = afterTokensWithIndex.map(token => token.text);
        const attentionValues = afterHeadData?.attention?.[selectedTokenIndex] || [];

        return {
            sourceWord,
            targetWords,
            attentionValues
        };
    }, [selectedTokenIndex, afterHeadData, afterTokensWithIndex]);

    return (
        <div className="flex flex-col space-y-6">
            {/* Header with comparison info and back button */}
            <div className="bg-white rounded-xl shadow-md p-3 sm:p-5 border border-indigo-100">
                <div className="flex flex-wrap justify-between items-center gap-2">
                    <div className="text-lg font-semibold text-gray-800 flex items-center">
                        <span className="text-indigo-600 mr-2">Attention Comparison</span>
                    </div>
                    <button
                        className="px-4 py-2 bg-gray-100 hover:bg-gray-200 rounded-lg text-gray-700 text-sm transition-colors flex items-center"
                        onClick={onExitComparison}
                    >
                        <ArrowLeft size={18} className="mr-2" />
                        Back to Regular View
                    </button>
                </div>


            </div>

            {/* Visualization Views - Changed from grid to flex column for more space */}
            <div className="flex flex-col gap-8">
                {/* Before View */}
                <div className="bg-white rounded-xl shadow-md p-3 sm:p-5 border border-indigo-100 w-full overflow-hidden">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                        <h2 className="text-lg font-semibold text-gray-800 flex items-center">
                            {activeView === "matrix" ? (
                                <Grid size={20} className="mr-2 text-indigo-600" />
                            ) : (
                                <GitBranch size={20} className="mr-2 text-indigo-600" />
                            )}
                            Original
                            {isAggregateMethod && (
                                <span className="ml-2 text-sm text-indigo-600 bg-indigo-50 px-2 py-1 rounded-md">
                                    {getMethodDisplayName()}
                                </span>
                            )}
                        </h2>
                        <div className="text-sm text-gray-500 flex flex-wrap items-center gap-y-1">
                            {isAggregateMethod ? (
                                <span className="bg-blue-50 text-blue-700 px-3 py-1 rounded-full">
                                    Aggregated across all layers and heads
                                </span>
                            ) : (
                                <span className="mr-3">
                                    Layer {selectedLayer + 1}, Head {selectedHead + 1}
                                </span>
                            )}
                            <span className="bg-indigo-100 text-indigo-800 px-2 py-1 rounded-full text-xs ml-2">
                                {activeView === "matrix" ? "Token Attention Matrix" : "Subword Token Flow"}
                            </span>
                        </div>
                    </div>

                    {/* Display original full sentence */}
                    <div className="bg-gray-50 p-3 mb-4 rounded-lg text-gray-700 text-sm border border-indigo-50">
                        <div className="font-medium mb-1">Original Sentence:</div>
                        <div className="text-base">
                            {originalSentence}
                        </div>
                    </div>

                    <div className="flex justify-center">
                        {activeView === "matrix" ? (
                            <ResponsiveWidth maxWidth={1000}>
                              {(width) => (
                                <AttentionMatrix
                                    tokens={beforeTokensWithIndex}
                                    head={{
                                        ...beforeHeadData,
                                        headIndex: selectedHead
                                    }}
                                    width={width}
                                    selectedTokenIndex={selectedTokenIndex}
                                />
                              )}
                            </ResponsiveWidth>
                        ) : (
                            <ResponsiveWidth maxWidth={1000}>
                              {(width) => (
                                <ParallelView
                                    tokens={beforeTokensWithIndex}
                                    head={{
                                        ...beforeHeadData,
                                        headIndex: selectedHead
                                    }}
                                    width={width}
                                    height={beforeData.tokens.length <= 10 ? 400 : 700}
                                    selectedTokenIndex={selectedTokenIndex}
                                />
                              )}
                            </ResponsiveWidth>
                        )}
                    </div>
                </div>

                {/* After View */}
                <div className="bg-white rounded-xl shadow-md p-3 sm:p-5 border border-indigo-100 w-full overflow-hidden">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                        <h2 className="text-lg font-semibold text-gray-800 flex items-center">
                            {activeView === "matrix" ? (
                                <Grid size={20} className="mr-2 text-indigo-600" />
                            ) : (
                                <GitBranch size={20} className="mr-2 text-indigo-600" />
                            )}
                            With "{replacementWord}"
                            {isAggregateMethod && (
                                <span className="ml-2 text-sm text-indigo-600 bg-indigo-50 px-2 py-1 rounded-md">
                                    {getMethodDisplayName()}
                                </span>
                            )}
                        </h2>
                        <div className="text-sm text-gray-500 flex flex-wrap items-center gap-y-1">
                            {isAggregateMethod ? (
                                <span className="bg-blue-50 text-blue-700 px-3 py-1 rounded-full">
                                    Aggregated across all layers and heads
                                </span>
                            ) : (
                                <span className="mr-3">
                                    Layer {selectedLayer + 1}, Head {selectedHead + 1}
                                </span>
                            )}
                            <span className="bg-indigo-100 text-indigo-800 px-2 py-1 rounded-full text-xs ml-2">
                                {activeView === "matrix" ? "Token Attention Matrix" : "Subword Token Flow"}
                            </span>
                        </div>
                    </div>

                    {/* Display replaced full sentence */}
                    <div className="bg-gray-50 p-3 mb-4 rounded-lg text-gray-700 text-sm border border-indigo-50">
                        <div className="font-medium mb-1">Replaced Sentence:</div>
                        <div className="text-base">
                            {replacedSentence}
                        </div>
                    </div>

                    <div className="flex justify-center">
                        {activeView === "matrix" ? (
                            <ResponsiveWidth maxWidth={1000}>
                              {(width) => (
                                <AttentionMatrix
                                    tokens={afterTokensWithIndex}
                                    head={{
                                        ...afterHeadData,
                                        headIndex: selectedHead
                                    }}
                                    width={width}
                                    selectedTokenIndex={selectedTokenIndex}
                                />
                              )}
                            </ResponsiveWidth>
                        ) : (
                            <ResponsiveWidth maxWidth={1000}>
                              {(width) => (
                                <ParallelView
                                    tokens={afterTokensWithIndex}
                                    head={{
                                        ...afterHeadData,
                                        headIndex: selectedHead
                                    }}
                                    width={width}
                                    height={afterData.tokens.length <= 10 ? 400 : 700}
                                    selectedTokenIndex={selectedTokenIndex}
                                />
                              )}
                            </ResponsiveWidth>
                        )}
                    </div>
                </div>
            </div>

            {/* Bar Charts - Added for the comparison view */}
            {selectedTokenIndex !== null && (
                <div className="flex flex-col gap-8">
                    {/* Before Bar Chart */}
                    {beforeWordAttentionData && (
                        <div className="bg-white rounded-xl shadow-md p-3 sm:p-5 border border-indigo-100">
                            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                                <h2 className="text-lg font-semibold text-gray-800 flex items-center">
                                    Token Attention Distribution (Original)
                                </h2>
                            </div>
                            <div className="flex justify-center">
                                <ResponsiveWidth maxWidth={1000}>
                                  {(width) => (
                                    <WordAttentionBarChart
                                        data={beforeWordAttentionData}
                                        width={width}
                                        height={450}
                                    />
                                  )}
                                </ResponsiveWidth>
                            </div>
                        </div>
                    )}

                    {/* After Bar Chart */}
                    {afterWordAttentionData && (
                        <div className="bg-white rounded-xl shadow-md p-3 sm:p-5 border border-indigo-100">
                            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                                <h2 className="text-lg font-semibold text-gray-800 flex items-center">
                                    Token Attention Distribution (With "{replacementWord}")
                                </h2>
                            </div>
                            <div className="flex justify-center">
                                <ResponsiveWidth maxWidth={1000}>
                                  {(width) => (
                                    <WordAttentionBarChart
                                        data={afterWordAttentionData}
                                        width={width}
                                        height={450}
                                    />
                                  )}
                                </ResponsiveWidth>
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

export default AttentionComparisonView; 