import fitz  # PyMuPDF
import re
import json
import os
import glob
import logging

# Setup basic logging
logging.basicConfig(level=logging.INFO, format='%(levelname)s: %(message)s')

# Constants
PDF_FOLDER = r"c:\Users\krish\OneDrive\Desktop\Epstein"
OUTPUT_FILE = r"c:\Users\krish\OneDrive\Desktop\Epstein\university_analysis\extracted_data.json"

# List of keywords that help identify higher education institutions.
UNIVERSITY_REGEX = re.compile(
    r'\b((?:[A-Z][A-Za-z\'\-\.]+\s+){0,3}(?:University|College|Institute of Technology|Polytechnic|Academy)\b|\b(?:University|College|Institute) of (?:\s+[A-Z][A-Za-z\'\-\.]+){1,3})\b', 
    re.IGNORECASE
)

# Context categories for the output
CONTEXT_CATEGORIES = {
    'Donation/Funding': r'\b(donat(e|ed|ion|ions)|gift|fund(ing)?|endow(ed|ment)|grant|support(ed)?)\b',
    'Affiliation/Role': r'\b(affiliat(ed|ion)|board|member|trustee|chair|professor|alumn(us|i)|graduat(e|ed)|fellow(ship)?)\b',
    'Event/Visit': r'\b(event|visit(ed)?|met|meeting|speech|spoke|attend(ed)?|conference|seminar)\b',
    'Legal/Investigation': r'\b(lawsuit|subpoena(ed)?|court|testi(fy|mony)|legal|sue(d)?|settle(ment|d)?|investigat(e|ion|ors))\b',
    'Correspondence': r'\b(email|letter|mail|correspond(ence|ed)|wrote|message)\b'
}

def determine_context(text):
    text_lower = text.lower()
    for cat, pattern in CONTEXT_CATEGORIES.items():
        if re.search(pattern, text_lower):
            return cat
    return 'Unclear Context'

def clean_text(text):
    if text is None: return ""
    # Normalize unicode to basic chars where possible, remove extra spaces
    text = text.replace('\n', ' ').replace('\r', ' ')
    text = re.sub(r'\s+', ' ', text)
    return text.strip()

def extract_surrounding_context(text, match_start, match_end, window=300):
    # Try to grab a clean sentence or paragraph around the match
    start_idx = max(0, match_start - window)
    end_idx = min(len(text), match_end + window)
    
    # Try snapping to sentence boundaries (rough approximation using period-space)
    text_window = text[start_idx:end_idx]
    
    # snap start
    first_period = text_window.find('. ')
    if first_period != -1 and first_period < window:
        final_start = start_idx + first_period + 2
    else:
        final_start = start_idx
        
    # snap end
    last_period = text_window.rfind('. ')
    if last_period != -1 and last_period > window:
        final_end = start_idx + last_period + 1
    else:
        final_end = end_idx
        
    quote = text[final_start:final_end].strip()
    return quote if quote else text_window.strip()

def process_pdfs():
    results = []
    pdf_files = glob.glob(os.path.join(PDF_FOLDER, "*.pdf"))
    
    if not pdf_files:
        logging.warning("No PDF files found in the specified directory.")
        return
        
    for pdf_path in pdf_files:
        filename = os.path.basename(pdf_path)
        logging.info(f"Processing {filename}...")
        
        try:
            doc = fitz.open(pdf_path)
            for page_num in range(len(doc)):
                page = doc[page_num]
                raw_text = page.get_text("text")
                if not raw_text:
                    continue
                
                cleaned_text = clean_text(raw_text)
                
                # We keep track of seen matches per page to avoid massive duplicates 
                # if the regex matches overlapping regions.
                seen_quotes = set()
                
                for match in UNIVERSITY_REGEX.finditer(cleaned_text):
                    uni_name = match.group(0).strip()
                    
                    # Filtering out common false positives and assigning confidence
                    words = uni_name.split()
                    lower_name = uni_name.lower()
                    
                    if len(words) <= 1 or lower_name in ["the university", "the college", "university of", "college of", "institute of"]:
                        confidence = "Low"
                        notes = "Generic or partial reference, missing distinct name."
                    elif ' ' not in uni_name.strip():
                        confidence = "Low"
                        notes = "Single word match, possibly generic."
                    else:
                        confidence = "High"
                        notes = ""
                        
                    quote = extract_surrounding_context(cleaned_text, match.start(), match.end())
                    
                    if quote in seen_quotes:
                        continue
                    seen_quotes.add(quote)
                    
                    category = determine_context(quote)
                    
                    # Truncate very long quotes for UI sanity, though user wants "verbatim"
                    # we keep it full but ensure it's a string
                    
                    results.append({
                        "id": f"{filename}-{page_num+1}-{len(results)}", # Unique ID for frontend React loop
                        "University": uni_name,
                        "Quote": quote,
                        "Context Summary": f"Found mention related to {category}." if category != 'Unclear Context' else "No clear explicit contextual keywords found.",
                        "Category": category,
                        "Document Name": filename,
                        "Page Number": page_num + 1,
                        "Confidence Score": confidence,
                        "Notes": notes
                    })
                    
            doc.close()
        except Exception as e:
            logging.error(f"Error processing {filename}: {e}")
            
    # Write to JSON
    # Remove any potential duplicates across the entire set (rare but possible if exact same page duplicated)
    unique_results = {f"{r['Document Name']}_{r['Page Number']}_{r['University']}_{r['Quote'][:50]}": r for r in results}.values()
    
    os.makedirs(os.path.dirname(OUTPUT_FILE), exist_ok=True)
    with open(OUTPUT_FILE, 'w', encoding='utf-8') as f:
        json.dump(list(unique_results), f, indent=4)
        
    logging.info(f"Extraction complete! Found {len(unique_results)} mentions. Saved to {OUTPUT_FILE}")

if __name__ == "__main__":
    process_pdfs()
