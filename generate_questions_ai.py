#!/usr/bin/env python3
"""
generate_questions_ai.py

Generate role- and level-specific interview questions using an LLM (OpenAI).

Usage:
  python generate_questions_ai.py --type technical --role frontend-engineer --level junior --count 250 --out data/frontend-technical-junior.json

Environment:
  - Set `OPENAI_API_KEY` to use OpenAI. If not set, the script will fallback to a simple template-based generator.

The script requests batches of questions and deduplicates them before saving.
"""

import argparse
import json
import os
import time
import uuid
from typing import List

try:
    import openai
except Exception:
    openai = None


def normalize(q: str) -> str:
    return " ".join(q.strip().lower().split())


def simple_template_generator(interview_type: str, role: str, level: str, count: int) -> List[dict]:
    # Fallback deterministic generator using templates to provide something usable offline.
    templates = [
        "Explain {topic} as it relates to {role} responsibilities.",
        "How would you approach {topic} for a {role} at a {level} level?",
        "Describe a pitfall when working with {topic} and how to avoid it.",
        "Give an example of a real-world problem where {topic} is important for a {role}.",
        "Walk through how you'd design a solution involving {topic} for a production system.",
        "What metrics would you track to evaluate {topic} in a project?",
        "How does {topic} interact with scalability and performance concerns?",
    ]

    topics = {
        'technical': ['system design', 'scalability', 'performance', 'algorithms', 'data structures', 'security', 'testing'],
        'behavioral': ['communication', 'conflict resolution', 'teamwork', 'leadership', 'time management'],
        'system-design': ['microservices', 'caching', 'database design', 'load balancing', 'fault tolerance'],
        'machine-learning': ['feature engineering', 'model evaluation', 'bias and fairness', 'training pipelines', 'data quality'],
        'product-management': ['roadmapping', 'prioritization', 'stakeholder management', 'metrics', 'go-to-market'],
    }

    chosen = topics.get(interview_type, topics['technical'])
    out = []
    i = 0
    while len(out) < count and i < count * 5:
        t = chosen[i % len(chosen)]
        template = templates[i % len(templates)]
        qtext = template.format(topic=t, role=role.replace('-', ' '), level=level)
        difficulty = ['easy', 'medium', 'hard'][i % 3]
        out.append({
            'id': str(uuid.uuid4()),
            'type': interview_type,
            'role': role,
            'level': level,
            'difficulty': difficulty,
            'tags': [t, role, level],
            'question': qtext
        })
        i += 1
    # dedupe
    seen = set()
    unique = []
    for it in out:
        k = normalize(it['question'])
        if k in seen:
            continue
        seen.add(k)
        unique.append(it)
    return unique[:count]


def call_openai_batch(interview_type: str, role: str, level: str, batch_size: int, model: str = 'gpt-4') -> List[dict]:
    prompt = f"""
You are an expert interview question writer. Produce exactly {batch_size} unique interview questions (no explanations) in strict JSON array format. Each item must be an object with keys: question, difficulty, tags.

Constraints:
- Questions should be varied and specific to the interview type: {interview_type}
- Role: {role}
- Experience level: {level}
- Difficulty should be one of: easy, medium, hard (distribute roughly evenly)
- Tags: an array of short keywords describing topic areas
- Avoid repeating phrasing or near-duplicates. Use concrete scenarios and role-specific framing.

Output only parseable JSON (array). Do not include any commentary.
"""

    resp = openai.ChatCompletion.create(
        model=model,
        messages=[{'role': 'user', 'content': prompt}],
        temperature=0.8,
        max_tokens=1500,
    )
    txt = resp.choices[0].message.content.strip()
    try:
        data = json.loads(txt)
        out = []
        for item in data:
            out.append({
                'id': str(uuid.uuid4()),
                'type': interview_type,
                'role': role,
                'level': level,
                'question': item.get('question') if isinstance(item, dict) else str(item),
                'difficulty': item.get('difficulty', 'medium') if isinstance(item, dict) else 'medium',
                'tags': item.get('tags', []) if isinstance(item, dict) else []
            })
        return out
    except Exception as e:
        raise RuntimeError('Failed to parse JSON from model response')


def generate_questions(interview_type: str, role: str, level: str, count: int, out_path: str, model: str = 'gpt-4'):
    results = []
    seen = set()

    if openai and os.environ.get('OPENAI_API_KEY'):
        openai.api_key = os.environ.get('OPENAI_API_KEY')
        remaining = count
        batch = 40
        while remaining > 0:
            b = min(batch, remaining)
            try:
                items = call_openai_batch(interview_type, role, level, b, model=model)
            except Exception as e:
                print('OpenAI call failed, falling back to template generator:', e)
                items = simple_template_generator(interview_type, role, level, b)

            # dedupe by normalized question
            for it in items:
                k = normalize(it['question'])
                if k in seen:
                    continue
                seen.add(k)
                results.append(it)
                if len(results) >= count:
                    break
            remaining = count - len(results)
            print(f'Collected {len(results)}/{count} questions...')
            time.sleep(1)
    else:
        print('OPENAI_API_KEY not found or openai package missing — using template fallback')
        results = simple_template_generator(interview_type, role, level, count)

    # final sanity dedupe (normalize)
    unique = []
    seen2 = set()
    for it in results:
        k = normalize(it['question'])
        if k in seen2:
            continue
        seen2.add(k)
        unique.append(it)

    # trim and write
    final = unique[:count]
    os.makedirs(os.path.dirname(out_path) or '.', exist_ok=True)
    with open(out_path, 'w', encoding='utf-8') as f:
        json.dump(final, f, indent=2, ensure_ascii=False)
    print(f'Wrote {len(final)} questions to {out_path}')


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--type', required=True, help='Interview type (e.g., technical, behavioral, machine-learning)')
    parser.add_argument('--role', required=True, help='Role (e.g., frontend-engineer, data-scientist)')
    parser.add_argument('--level', required=True, help='Experience level (junior, mid, senior)')
    parser.add_argument('--count', type=int, default=200, help='Number of questions to generate')
    parser.add_argument('--out', required=True, help='Output JSON file path')
    parser.add_argument('--model', default='gpt-4', help='LLM model to use when OPENAI_API_KEY is set')
    args = parser.parse_args()

    generate_questions(args.type, args.role, args.level, args.count, args.out, model=args.model)


if __name__ == '__main__':
    main()
