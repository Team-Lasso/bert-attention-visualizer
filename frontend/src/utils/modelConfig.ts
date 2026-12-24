import { ModelConfig } from './interfaces';
import { fetchAvailableModels } from '../services/modelService';
import pretrainedModels from '../data/pretrainedModels';

// Default model configurations as fallback
export const DEFAULT_MODELS: ModelConfig[] = pretrainedModels;

// Function to load models from backend, falling back to defaults if needed
export const loadAvailableModels = async (): Promise<ModelConfig[]> => {
  try {
    const backendModels = await fetchAvailableModels();
    if (backendModels.length > 0) {
      return backendModels;
    }
    console.warn('No models returned from backend, using defaults');
    return DEFAULT_MODELS;
  } catch (error) {
    console.error('Error loading models from backend:', error);
    console.warn('Using default model configurations');
    return DEFAULT_MODELS;
  }
}; 