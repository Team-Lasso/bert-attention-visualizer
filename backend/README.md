---
title: BERT Attention Visualizer API
emoji: 🧠
colorFrom: blue
colorTo: indigo
sdk: docker
sdk_version: "3.9"
app_file: app_hf.py
app_port: 7860
pinned: false
license: mit
---

Check out the configuration reference at https://huggingface.co/docs/hub/spaces-config-reference

# BERT Attention Visualizer API

This is the FastAPI and PyTorch backend for the BERT Attention Visualizer. It provides tokenization, masked word prediction and attention data for BERT, RoBERTa, DistilBERT and TinyBERT models.

- Live demo: [bert-attention-visualizer-seven.vercel.app](https://bert-attention-visualizer-seven.vercel.app)
- Source, screenshots and system architecture: [GitHub](https://github.com/Team-Lasso/bert-attention-visualizer)

## Local Development

You need Python 3.12 or newer. Package versions are pinned in `requirements.txt`.

```bash
python3 -m venv .venv
source .venv/bin/activate  # On Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload
```

The API runs at `http://localhost:8000`, with interactive docs at `/docs`. On Hugging Face Spaces, `app_hf.py` runs the same app on port 7860.

## Configuration

| Variable | Default | Purpose |
|---|---|---|
| `CORS_ALLOW_ORIGINS` | The live demo and `http://localhost:5173`, `http://localhost:3000` | Comma-separated frontend addresses allowed to call the API. If you deploy your own frontend, set this in the Space settings. |
| `PORT` | `7860` | Port used by `app_hf.py` |

`.env` is not loaded automatically.

## API Endpoints

### GET /models

Returns the available models.

Response:

```json
{
  "models": [
    { "id": "bert-base-uncased", "name": "BERT Base Uncased" }
    // ...other models
  ]
}
```

### POST /tokenize

Tokenizes input text using the specified model.

Request body:

```json
{
  "text": "The cat sat on the mat",
  "model_name": "bert-base-uncased"
}
```

Response:

```json
{
  "tokens": [
    { "text": "[CLS]", "index": 0 },
    { "text": "the", "index": 1 },
    { "text": "cat", "index": 2 }
    // ...other tokens
  ]
}
```

### POST /predict_masked

Masks one word and predicts what could go there. `mask_index` is the token position returned by `/tokenize`, so position 0 is the start token (`[CLS]` or `<s>`). Scores are probabilities across the whole vocabulary.

Request body:

```json
{
  "text": "The cat sat on the mat",
  "mask_index": 2,
  "model_name": "bert-base-uncased",
  "top_k": 10
}
```

Response:

```json
{
  "predictions": [
    { "word": "man", "score": 0.058 },
    { "word": "girl", "score": 0.037 }
    // ...other predictions
  ]
}
```

### POST /attention

Retrieves attention matrices for visualizing attention patterns between tokens.

Request body:

```json
{
  "text": "The cat sat on the mat",
  "model_name": "bert-base-uncased",
  "visualization_method": "raw"
}
```

Response:

```json
{
  "attention_data": {
    "tokens": [
      {"text": "[CLS]", "index": 0},
      {"text": "the", "index": 1},
      // ...other tokens
    ],
    "layers": [
      {
        "layerIndex": 0,
        "heads": [
          {
            "headIndex": 0,
            "attention": [
              [0.1, 0.2, 0.3, ...],  // Attention weights from token 0 to all tokens
              [0.2, 0.5, 0.1, ...],  // Attention weights from token 1 to all tokens
              // ...attention weights for other tokens
            ]
          },
          // ...other attention heads
        ]
      },
      // ...other layers
    ]
  }
}
```

### POST /attention_comparison

Compares attention patterns before and after replacing a word in the input text. `masked_index` is a token position, as in `/predict_masked`.

Request body:

```json
{
  "text": "The cat sat on the mat",
  "masked_index": 2,
  "replacement_word": "dog",
  "model_name": "bert-base-uncased",
  "visualization_method": "raw"
}
```

Response:

```json
{
  "before_attention": {
    // Original attention data structure (same format as /attention endpoint)
  },
  "after_attention": {
    // Attention data after replacement (same format as /attention endpoint)
  }
}
```

## Available Models

- `bert-base-uncased`: BERT Base Uncased model (12 layers, 768 hidden dimensions)
- `roberta-base`: RoBERTa Base model (12 layers, 768 hidden dimensions)
- `distilbert-base-uncased`: DistilBERT Base Uncased model (6 layers, 768 hidden dimensions)
- `EdwinXhen/TinyBert_6Layer_MLM`: TinyBERT 6 Layer model (6 layers, 768 hidden dimensions; community checkpoint without a model card)

## Attention Visualization Methods

The API supports three attention visualization methods, which can be specified using the `visualization_method` parameter in the `/attention` and `/attention_comparison` endpoints:

- `raw`: Shows the raw attention weights from each attention head. This is the direct output from the model's attention mechanism.

- `rollout`: Implements Attention Rollout, which recursively combines attention weights across all layers through matrix multiplication. This accounts for how attention propagates through the network and incorporates the effect of residual connections, providing a more holistic view of token relationships.

- `flow`: Implements Attention Flow, which treats the multi-layer attention weights as a graph network and uses maximum flow algorithms to measure information flow between tokens. This method accounts for all possible paths through the network, revealing important connections that might not be apparent in raw attention weights.

## RoBERTa Token Handling

RoBERTa tokens are automatically cleaned to remove the leading 'Ġ' character (which represents spaces in the original RoBERTa tokenizer) for better visualization in the frontend.

## Performance

- Models load on first use and stay in memory. The Docker image already contains the weights.
- A CUDA GPU is used when one is available; otherwise models run on the CPU.
- Attention data grows with the square of the sentence length, so the frontend limits input to 30 words.
