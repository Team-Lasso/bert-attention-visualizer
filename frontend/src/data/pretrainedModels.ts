import { ModelConfig } from '../types';

export const pretrainedModels: ModelConfig[] = [
  {
    id: 'bert-base-uncased',
    name: 'BERT Base Uncased',
    description: 'The original BERT base model with 12 layers. Uncased: ignores capitalization',
    parameters: '110M parameters',
    tokenizer: 'WordPiece',
    architecture: 'Transformer Encoder',
    defaultLayers: 12,
    defaultHeads: 12,
    icon: 'server'
  },
  {
    id: 'roberta-base',
    name: 'RoBERTa Base',
    description: 'BERT architecture retrained with dynamic masking and larger batches. Case-sensitive',
    parameters: '125M parameters',
    tokenizer: 'Byte-level BPE',
    architecture: 'Transformer Encoder',
    defaultLayers: 12,
    defaultHeads: 12,
    icon: 'cpu'
  },
  {
    id: 'distilbert-base-uncased',
    name: 'DistilBERT Base Uncased',
    description: 'A 6-layer model distilled from BERT Base, with 40% fewer parameters. Uncased',
    parameters: '67M parameters',
    tokenizer: 'WordPiece',
    architecture: 'Transformer Encoder',
    defaultLayers: 6,
    defaultHeads: 12,
    icon: 'cpu'
  },
  {
    id: 'EdwinXhen/TinyBert_6Layer_MLM',
    name: 'TinyBERT 6 Layer',
    description: 'A 6-layer BERT model with a masked language modeling head, about the size of DistilBERT. Uncased',
    parameters: '67M parameters',
    tokenizer: 'WordPiece',
    architecture: 'Transformer Encoder',
    defaultLayers: 6,
    defaultHeads: 12,
    icon: 'cpu'
  },
];

export default pretrainedModels; 