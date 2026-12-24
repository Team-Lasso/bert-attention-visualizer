import torch
import numpy as np
from scipy.sparse import csr_array
from scipy.sparse.csgraph import maximum_flow
from typing import List, Dict, Any, Optional, Tuple

#############################################
# Attention Rollout Calculation Function
#############################################
def compute_attention_rollout(attentions, add_identity: bool = True, debug: bool = False):
    """
    Compute attention rollout from raw attention matrices (Abnar & Zuidema, 2020):
    rollout_l = A_l @ rollout_(l-1), where A_l includes the residual connection.
    Rows are final-layer tokens and columns are input tokens.
    
    Args:
        attentions: List of attention tensors from the model
        add_identity: Whether to add identity matrix to each attention layer
        debug: Whether to print debug information
        
    Returns:
        The attention rollout matrix
    """
    num_layers = len(attentions)
    seq_len = attentions[0].size(-1)
    rollout = torch.eye(seq_len)
    for i, att in enumerate(attentions):
        att_avg = att.squeeze(0).mean(dim=0).cpu()
        if add_identity:
            att_aug = att_avg + torch.eye(seq_len)
        else:
            att_aug = att_avg
        att_aug = att_aug / (att_aug.sum(dim=-1, keepdim=True) + 1e-8)
        att_aug = torch.nan_to_num(att_aug, nan=0.0, posinf=0.0, neginf=0.0)
        # Later layers attend to the outputs of earlier ones, so they multiply on the left
        rollout = att_aug @ rollout
        if debug:
            print(f"[DEBUG] Rollout after layer {i+1}:")
            print(att_aug)
            print(rollout)
    
    # Normalize rollout to ensure it sums to 1.0 exactly
    rollout_sum = rollout.sum(dim=-1, keepdim=True)
    # Handle zero sums to avoid division by zero
    is_zero_sum = (rollout_sum == 0)
    if is_zero_sum.any():
        # For rows with zero sum, distribute evenly
        seq_len = rollout.size(-1)
        even_dist = torch.ones_like(rollout) / seq_len
        rollout = torch.where(is_zero_sum, even_dist, rollout / rollout_sum)
    else:
        rollout = rollout / rollout_sum
        
    return rollout

#############################################
# Attention Flow Calculation Function
#############################################
# scipy's max-flow solver needs integer capacities. Each token's outgoing capacities
# sum to 1, so this keeps 8 decimal places while staying well within int32.
FLOW_CAPACITY_SCALE = 10**8

def compute_attention_flow(attentions, add_identity: bool = True, debug: bool = False):
    """
    Compute attention flow from raw attention matrices (Abnar & Zuidema, 2020).
    Node (l, k) is token k after layer l; layer 0 is the input. Edges run from each
    token to the previous-layer tokens it attends to, with attention as capacity.
    
    Args:
        attentions: List of attention tensors from the model
        add_identity: Whether to add identity matrix to each attention layer
        debug: Whether to print debug information
        
    Returns:
        Flow matrix. Rows are final-layer tokens and columns are input tokens,
        matching attention rollout.
    """
    num_layers = len(attentions)
    seq_len = attentions[0].size(-1)
    total_nodes = (num_layers + 1) * seq_len
    capacity = np.zeros((total_nodes, total_nodes), dtype=np.int32)
    for i, att in enumerate(attentions):
        att_aug = att.squeeze(0).mean(dim=0).cpu().double().numpy()
        if add_identity:
            att_aug = att_aug + np.eye(seq_len)
        att_aug = att_aug / att_aug.sum(axis=-1, keepdims=True)
        rows = slice((i + 1) * seq_len, (i + 2) * seq_len)
        cols = slice(i * seq_len, (i + 1) * seq_len)
        capacity[rows, cols] = np.rint(att_aug * FLOW_CAPACITY_SCALE)
    graph = csr_array(capacity)
    
    flow_matrix = np.zeros((seq_len, seq_len))
    for i in range(seq_len):
        source = num_layers * seq_len + i
        for sink in range(seq_len):
            flow_matrix[i, sink] = maximum_flow(graph, source, sink).flow_value
    
    # Normalize each row to sum to 1.0
    flow_matrix = flow_matrix / flow_matrix.sum(axis=-1, keepdims=True)
    if debug:
        print("[DEBUG] Final flow matrix:")
        print(flow_matrix)
    return flow_matrix

#############################################
# Process Attention with Selected Method
#############################################
def process_attention_with_method(attention_matrices, method: str = "raw", debug: bool = False) -> List[Dict[str, Any]]:
    """
    Process attention matrices using the specified method
    
    Args:
        attention_matrices: List of attention tensors from the model
        method: Method to use (raw, rollout, flow)
        debug: Whether to print debug information
        
    Returns:
        Processed attention data in the same format as the original attention data
    """
    if method == "raw":
        # Return raw attention as is
        return attention_matrices
    
    # Convert to list if it's a tuple
    if isinstance(attention_matrices, tuple):
        attention_matrices = list(attention_matrices)
    
    # Get dimensions
    num_layers = len(attention_matrices)
    
    if method == "rollout":
        # Calculate rollout attention
        rollout_matrix = compute_attention_rollout(attention_matrices, add_identity=True, debug=debug)
        
        # Create new attention matrices with rollout values
        new_attention_matrices = []
        for layer_idx in range(num_layers):
            # For each layer, we'll use the same rollout matrix for all heads
            heads = attention_matrices[layer_idx].shape[1]  # Number of heads
            layer_data = {"layerIndex": layer_idx, "heads": []}
            
            for head_idx in range(heads):
                # Convert rollout matrix to list format for this head
                attention_matrix = rollout_matrix.cpu().tolist()
                
                layer_data["heads"].append({
                    "headIndex": head_idx,
                    "attention": attention_matrix
                })
            
            new_attention_matrices.append(layer_data)
        
        return new_attention_matrices
    
    elif method == "flow":
        # Calculate flow attention
        flow_matrix = compute_attention_flow(attention_matrices, add_identity=True, debug=debug)
        
        # Create new attention matrices with flow values
        new_attention_matrices = []
        for layer_idx in range(num_layers):
            # For each layer, we'll use the same flow matrix for all heads
            heads = attention_matrices[layer_idx].shape[1]  # Number of heads
            layer_data = {"layerIndex": layer_idx, "heads": []}
            
            for head_idx in range(heads):
                # Convert flow matrix to list format for this head
                attention_matrix = flow_matrix.tolist()
                
                layer_data["heads"].append({
                    "headIndex": head_idx,
                    "attention": attention_matrix
                })
            
            new_attention_matrices.append(layer_data)
        
        return new_attention_matrices
    
    else:
        raise ValueError(f"Unknown attention processing method: {method}") 