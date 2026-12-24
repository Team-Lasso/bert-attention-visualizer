# BERT Attention Visualizer

A tool for visualizing attention patterns in BERT, RoBERTa, DistilBERT, and TinyBERT models.

**[Live demo](https://bert-attention-visualizer-seven.vercel.app)** · [Screenshots](#screenshots) · [System architecture](#system-architecture) · [Local development](#local-development) · [Documentation](docs/00-index.md)

## Features

- **Multiple Transformer Models**: Supports BERT, RoBERTa, DistilBERT, and TinyBERT models
- **Interactive Visualizations**: Matrix view and parallel view for attention patterns
- **Advanced Attention Analysis**: Raw attention, attention rollout, and attention flow visualization methods
- **Word Masking & Prediction**: Analyze how models predict masked tokens
- **Comparative Analysis**: Compare attention patterns before and after word replacement
- **Model Comparison**: View two models side by side on the same sentence

## Screenshots

**Mask a word and see what the model predicts**

![Masking "cat" in a sentence, with BERT's top five predictions](docs/images/masking.png)

**Matrix view**: in this BERT head (layer 3, head 1), each word attends almost entirely to the next one.

![Attention heatmap for BERT layer 3, head 1](docs/images/matrix-view.png)

**Parallel view**: select a token to see where its attention goes.

![Lines from the token "sat" to every other token, with percentages](docs/images/parallel-view.png)

<details>
<summary><b>Model comparison</b>: BERT and RoBERTa on the same sentence</summary>

![Heatmaps for BERT and RoBERTa on the same sentence](docs/images/model-comparison.png)

</details>

## System Architecture

```mermaid
flowchart LR
    subgraph FE["Frontend: React, TypeScript, D3 (Vercel)"]
        Pages["Pages<br/>Visualizer, Compare, Guide"] --> Hooks["Hooks<br/>state and selection"]
        Pages --> Charts["Charts<br/>matrix, parallel view, bars"]
        Hooks --> Service["modelService.ts<br/>API calls"]
        Pages --> Service
    end
    subgraph BE["Backend: FastAPI (Hugging Face Space, Docker)"]
        Routes["Routes"] --> Models["Model cache<br/>PyTorch, Transformers"]
        Routes --> Processing["attention_processing.py<br/>rollout and flow"]
    end
    Service -->|"JSON over HTTP"| Routes
```

1. The browser sends a sentence, a model name and a visualization method to the backend.
2. The backend tokenizes the sentence, runs the model and collects the attention from every layer and head. Models stay in memory after their first use.
3. For rollout and flow, it combines all layers into one matrix.
4. The browser draws the result. Changing layer, head or view needs no new request; changing the method does.

| Endpoint | Purpose |
|---|---|
| `GET /models` | List available models |
| `POST /tokenize` | Split text into tokens |
| `POST /attention` | Attention for a sentence (raw, rollout or flow) |
| `POST /predict_masked` | Top predictions for a masked word |
| `POST /attention_comparison` | Attention before and after replacing a word |

### Project Structure

```
frontend/src/
  components/    pages and D3 charts
  hooks/         app state: data, model, selection, view controls
  services/      calls to the backend
  data/          model descriptions
backend/
  main.py        local entry point (app_hf.py on Hugging Face)
  routes/        one file per endpoint
  models.py      supported models and the in-memory cache
  attention_processing.py   rollout and flow
docs/            specifications, design and testing notes
```

## Attention Visualization Methods

The tool supports three different methods for visualizing attention:

1. **Raw Attention**: Shows the direct attention weights from each attention head, exactly as output by the model.

2. **Attention Rollout**: Recursively combines attention weights across all layers through matrix multiplication. This accounts for how attention propagates through the network and incorporates the effect of residual connections, providing a more holistic view of token relationships.

3. **Attention Flow**: Treats the multi-layer attention weights as a graph network and uses maximum flow algorithms to measure information flow between tokens. This method accounts for all possible paths through the network, revealing important connections that might not be apparent in raw attention weights.

## CI/CD with GitHub Actions

This project uses GitHub Actions for automated deployment:
- Frontend is deployed to Vercel
- Backend is deployed to Hugging Face Spaces

### Setup Instructions

#### 1. Fork this repository

#### 2. Configure GitHub Secrets

Add the following secrets to your GitHub repository:

For frontend deployment:
- `VERCEL_TOKEN`: Your Vercel API token
- `VERCEL_ORG_ID`: Your Vercel organization ID
- `VERCEL_PROJECT_ID`: Your Vercel project ID
- `HUGGINGFACE_SPACE_URL`: The URL of your Hugging Face Space, without a trailing slash (e.g., `https://your-username-bert-visualizer.hf.space`)

For backend deployment:
- `HUGGINGFACE_TOKEN`: A Hugging Face API token with write access
- `HUGGINGFACE_SPACE_ID`: Your Hugging Face Space ID (e.g., username/space-name)

If you host the backend somewhere other than Hugging Face Spaces, set the environment variable `CORS_ALLOW_ORIGINS` to your frontend's address (e.g., `https://your-app.vercel.app`), or browsers will block its requests. Hugging Face Spaces already allows requests from any site.

#### 3. Setup Vercel Project

1. Install Vercel CLI: `npm i -g vercel`
2. Navigate to the frontend directory: `cd frontend`
3. Link to Vercel: `vercel link`
4. Get your Vercel project ID and org ID from the generated `.vercel/project.json` file

#### 4. Setup Hugging Face Space

1. Create a new Space on Hugging Face: https://huggingface.co/spaces/new
2. Choose "Docker" Space type
3. Note your Space ID (username/space-name)
4. Get your Hugging Face token from: https://huggingface.co/settings/tokens

#### 5. Trigger Deployments

The deployments will be triggered automatically when you push changes to the main branch:
- Changes in the `frontend/` directory will trigger the frontend workflow
- Changes in the `backend/` directory will trigger the backend workflow

You can also trigger deployments manually from the "Actions" tab in GitHub.

## Local Development

You need Python 3.12+ and Node.js 20+. Run the backend and frontend in separate terminals.

### Backend

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate  # On Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload
```

The API runs at `http://localhost:8000`, with interactive docs at `http://localhost:8000/docs`. Each model is downloaded from Hugging Face the first time you use it.

### Frontend

```bash
cd frontend
npm install
npm run dev
```

The app runs at `http://localhost:5173`.

## Connecting Backend and Frontend

- In development: The frontend connects to the backend using a proxy configured in `vite.config.ts`
- In production: The frontend connects to the backend using the URL specified in the `VITE_API_URL` environment variable, which is set during the GitHub Actions workflow

## Usage

1. Open your browser and navigate to `http://localhost:5173`
2. Select a model from the available options
3. Enter a sentence of up to 30 words
4. Explore attention patterns across different layers and heads
5. Try masking a token by clicking on it to see the model's predictions
6. Switch between visualization methods (raw, rollout, flow) to gain different insights
7. Pick a prediction to compare attention before and after replacing the word
8. Open **Compare Models** to see two models on the same sentence

## Supported Models

Currently, the following models are supported:

- `bert-base-uncased`: BERT Base Uncased (12 layers, 768 hidden dimensions)
- `roberta-base`: RoBERTa Base (12 layers, 768 hidden dimensions)
- `distilbert-base-uncased`: DistilBERT Base Uncased (6 layers, 768 hidden dimensions)
- `EdwinXhen/TinyBert_6Layer_MLM`: TinyBERT 6 Layer (6 layers, 768 hidden dimensions; community checkpoint without a model card)

To add a model, register it in `MODEL_CONFIGS` in `backend/models.py`, describe it in `frontend/src/data/pretrainedModels.ts`, and add it to the download list in `backend/Dockerfile`.

## References

- Attention rollout and flow: Abnar & Zuidema, [Quantifying Attention Flow in Transformers](https://arxiv.org/abs/2005.00928) (2020)

## License

[MIT](LICENSE)
