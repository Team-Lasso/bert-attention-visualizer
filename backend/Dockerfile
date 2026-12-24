FROM python:3.12-slim

WORKDIR /code

# Create a directory for model cache with appropriate permissions
RUN mkdir -p /code/model_cache && chmod -R 777 /code/model_cache

# Set environment variables for model caching
ENV HF_HOME=/code/model_cache
ENV HUGGINGFACE_HUB_CACHE=/code/model_cache

# Copy requirements and install
COPY ./requirements.txt /code/requirements.txt
RUN pip install --no-cache-dir -r /code/requirements.txt

# Download NLTK data during build
RUN python -m nltk.downloader punkt averaged_perceptron_tagger stopwords
RUN mkdir -p /usr/local/share/nltk_data && chmod -R 777 /usr/local/share/nltk_data

# Bake model weights into the image so the first request doesn't pay the
# download cost. /code/model_cache is ephemeral, so without this every
# container restart re-downloads ~2GB on demand.
RUN python -c "\
from transformers import AutoTokenizer, AutoModel, AutoModelForMaskedLM; \
models = ['bert-base-uncased', 'roberta-base', 'distilbert-base-uncased', 'EdwinXhen/TinyBert_6Layer_MLM']; \
[(AutoTokenizer.from_pretrained(m), AutoModel.from_pretrained(m), AutoModelForMaskedLM.from_pretrained(m)) for m in models]" \
    && chmod -R 777 /code/model_cache

# The weights are in the image, so never wait on Hugging Face at runtime.
ENV HF_HUB_OFFLINE=1

# Copy all files from backend to the root of the container
COPY . /code/

# Expose the port that the app will run on
EXPOSE 7860

# Run the application with the correct settings for HF Spaces
CMD ["python", "app_hf.py"]
