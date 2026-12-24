import { ModelConfig, Token, WordPrediction, AttentionData } from '../utils/interfaces';
import pretrainedModels from '../data/pretrainedModels';
import { getApiUrl } from '../utils/api';

// Use the API utils to get the correct URL based on environment
const getEndpointUrl = (endpoint: string): string => {
  return getApiUrl(endpoint);
};

/**
 * Fetch available PyTorch models from the backend
 */
export const fetchAvailableModels = async (): Promise<ModelConfig[]> => {
  try {
    const response = await fetch(`${getEndpointUrl('models')}`);
    if (!response.ok) {
      console.warn('Failed to fetch models from backend, using predefined models');
      return pretrainedModels;
    }

    const data = await response.json();

    // Map backend models to frontend model configs
    const backendModels = data.models.map((model: { id: string, name: string }) => {
      // First try to find the model in our predefined list
      const predefinedModel = pretrainedModels.find(pm => pm.id === model.id);

      if (predefinedModel) {
        return predefinedModel;
      }

      // If not found, create a default config
      return {
        id: model.id,
        name: model.name,
        description: `PyTorch implementation of ${model.name}`,
        parameters: model.id.includes('bert-base') ? '110M parameters' : '125M parameters',
        tokenizer: model.id.includes('roberta') ? 'Byte-level BPE' : 'WordPiece',
        architecture: model.id.includes('roberta') ? 'Transformer Encoder (RoBERTa)' : 'Transformer Encoder (BERT)',
        defaultLayers: model.id.includes('large') ? 24 : 12,
        defaultHeads: model.id.includes('large') ? 16 : 12,
        icon: 'server'
      };
    });

    return backendModels;
  } catch (error) {
    console.error('Error fetching models:', error);
    // The predefined list mirrors the backend's MODEL_CONFIGS
    return pretrainedModels;
  }
};

/**
 * Tokenize text using the specified model
 */
export const tokenizeText = async (text: string, modelName: string): Promise<Token[]> => {
  try {
    // Properly handle punctuation by letting the backend tokenizer handle it
    const response = await fetch(`${getEndpointUrl('tokenize')}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        text,
        model_name: modelName,
      }),
    });

    if (!response.ok) {
      throw new Error(`Failed to tokenize text: ${response.statusText}`);
    }

    const data = await response.json();
    return data.tokens;
  } catch (error) {
    console.error('Error tokenizing text:', error);
    throw error;
  }
};

/**
 * Predict the word at a token position.
 * tokenIndex counts special tokens, as in the /tokenize and /attention responses.
 * The original sentence is sent untouched, because spacing and subword pieces matter
 * to the tokenizer; the backend masks the word at that position. Scores are
 * probabilities over the model's whole vocabulary, so they need not sum to 1.
 */
export const getMaskedPredictions = async (
  text: string,
  tokenIndex: number,
  modelName: string,
  topK: number = 10
): Promise<WordPrediction[]> => {
  try {
    const response = await fetch(`${getEndpointUrl('predict_masked')}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        text,
        mask_index: tokenIndex,
        model_name: modelName,
        top_k: topK,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`Prediction error: ${response.status} - ${errorText}`);
      throw new Error(`Failed to get predictions: ${response.statusText}`);
    }

    const data = await response.json();
    return data.predictions.slice(0, 5);
  } catch (error) {
    console.error('Error getting masked predictions:', error);
    throw error;
  }
};

/**
 * Get attention data for a sentence using the specified model
 * Now requires a working backend connection - no fallback to sample data
 */
export const getAttentionData = async (
  text: string,
  modelName: string,
  visualizationMethod: 'raw' | 'rollout' | 'flow' = 'raw'
): Promise<AttentionData> => {
  try {
    console.log(`Fetching attention data for: "${text}" with model: ${modelName}, method: ${visualizationMethod}`);

    const response = await fetch(`${getEndpointUrl('attention')}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        text,
        model_name: modelName,
        visualization_method: visualizationMethod
      }),
    });

    // If we get a 404, the endpoint doesn't exist
    if (response.status === 404) {
      throw new Error('Attention endpoint not found. Please make sure the backend server is running and supports the /attention endpoint.');
    }

    if (!response.ok) {
      throw new Error(`Failed to get attention data: ${response.status} ${response.statusText}`);
    }

    const data = await response.json();
    console.log('Successfully received attention data from backend');

    // Validate the data structure
    if (!data.attention_data) {
      throw new Error('Backend response is missing attention_data field');
    }

    const attentionData = data.attention_data;

    // Verify that the data has the expected structure
    if (!Array.isArray(attentionData.tokens) || !Array.isArray(attentionData.layers)) {
      throw new Error('Invalid attention data structure received from backend');
    }

    // Log some statistics about the data
    console.log(`Received attention data for ${attentionData.tokens.length} tokens, ${attentionData.layers.length} layers`);
    if (attentionData.layers.length > 0) {
      const firstLayer = attentionData.layers[0];
      console.log(`First layer has ${firstLayer.heads.length} heads`);
      if (firstLayer.heads.length > 0) {
        const firstHead = firstLayer.heads[0];
        console.log(`First head's attention matrix dimensions: ${firstHead.attention.length}x${firstHead.attention[0]?.length || 0}`);
      }
    }

    // Add mask predictions placeholder as they're not directly included in backend response
    // This will allow compatibility with the rest of the application that expects maskPredictions
    if (!attentionData.maskPredictions) {
      attentionData.maskPredictions = [];
    }

    return attentionData;
  } catch (error) {
    console.error('Error getting attention data:', error);
    throw error; // Re-throw the error instead of falling back to sample data
  }
};

/**
 * Get comparison of attention data before and after replacing a masked token
 * This calls the attention_comparison endpoint in the backend
 */
export const getAttentionComparison = async (
  text: string,
  maskedIndex: number,
  replacementWord: string,
  modelName: string,
  visualizationMethod: 'raw' | 'rollout' | 'flow' = 'raw'
): Promise<{ before_attention: AttentionData, after_attention: AttentionData }> => {
  try {
    const isRoberta = modelName.includes('roberta');
    console.log(`Fetching attention comparison for: "${text}" with replacement "${replacementWord}" at index ${maskedIndex} (using ${isRoberta ? 'RoBERTa' : 'BERT'})`);
    console.log(`Visualization method: ${visualizationMethod}`);

    // For RoBERTa, we need to handle token vs word indices differently
    // The backend now handles this internally with robust token-to-word mapping

    const response = await fetch(`${getEndpointUrl('attention_comparison')}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        text,
        masked_index: maskedIndex,
        replacement_word: replacementWord,
        model_name: modelName,
        visualization_method: visualizationMethod
      }),
    });

    if (response.status === 404) {
      throw new Error('Attention comparison endpoint not found. Please make sure the backend supports the /attention_comparison endpoint.');
    }

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`Error from attention comparison endpoint: ${response.status}`, errorText);
      throw new Error(`Failed to get attention comparison data: ${response.status} ${response.statusText}`);
    }

    const data = await response.json();
    console.log('Successfully received attention comparison data from backend');

    // Validate the data structure
    if (!data.before_attention || !data.after_attention) {
      throw new Error('Backend response is missing before_attention or after_attention field');
    }

    // Log the "before" and "after" tokens for debugging
    console.log(`Before tokens (${data.before_attention.tokens.length}): ${data.before_attention.tokens.map((t: { text: string }) => t.text).join(', ')}`);
    console.log(`After tokens (${data.after_attention.tokens.length}): ${data.after_attention.tokens.map((t: { text: string }) => t.text).join(', ')}`);

    // Add maskPredictions placeholders if not present
    if (!data.before_attention.maskPredictions) {
      data.before_attention.maskPredictions = [];
    }
    if (!data.after_attention.maskPredictions) {
      data.after_attention.maskPredictions = [];
    }

    return {
      before_attention: data.before_attention,
      after_attention: data.after_attention
    };
  } catch (error) {
    console.error('Error getting attention comparison data:', error);
    throw error;
  }
};

/**
 * Fetch attention data for a sentence using the specified model - 
 * an alias for getAttentionData with more consistent naming
 */
export const fetchAttentionData = async (
  params: {
    text: string;
    model_name: string;
    visualization_method?: 'raw' | 'rollout' | 'flow';
  }
): Promise<AttentionData> => {
  return getAttentionData(
    params.text,
    params.model_name,
    params.visualization_method || 'raw'
  );
};