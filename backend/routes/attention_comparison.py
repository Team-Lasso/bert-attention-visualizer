from fastapi import APIRouter
from classes import *
from helpers import *
from attention_comparison_helpers import *
from routes.attention import get_attention_matrices
router = APIRouter()


@router.post("", response_model=AttentionComparisonResponse)
async def get_attention_comparison(request: ComparisonRequest):
    """
    Dispatcher for attention comparison - routes to the appropriate model-specific implementation
    """
    # Log request details
    print(f"\n\n=== ATTENTION COMPARISON REQUEST ===")
    print(f"Text: '{request.text}'")
    print(f"Masked index: {request.masked_index}")
    print(f"Replacement word: '{request.replacement_word}'")
    print(f"Model: {request.model_name}")
    print(f"Visualization method: {request.visualization_method}")
    
    # Replace the exact word at masked_index. The model-specific implementations below
    # are only fallbacks for when the index doesn't identify a replaceable word.
    _, tokenizer = get_model_and_tokenizer(request.model_name)
    replaced_text = replace_word_at_token(
        request.text, tokenizer, request.masked_index, request.replacement_word.strip()
    )
    if replaced_text is not None:
        print(f"Replaced text: '{replaced_text}'")
        before, after = [
            await get_attention_matrices(AttentionRequest(
                text=text,
                model_name=request.model_name,
                visualization_method=request.visualization_method
            ))
            for text in (request.text, replaced_text)
        ]
        return {
            "before_attention": before["attention_data"],
            "after_attention": after["attention_data"]
        }
    
    # Dispatch based on model type
    if "roberta" in request.model_name.lower():
        return await get_attention_comparison_roberta(request)
    else:
        # Both BERT and DistilBERT use the same tokenization approach (WordPiece)
        # and can use the same comparison implementation
        return await get_attention_comparison_bert(request)


