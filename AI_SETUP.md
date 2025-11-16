# AI Integration Setup

The IntervYou platform supports AI-generated interview questions through multiple providers. Currently, the system falls back to curated question templates when no AI API keys are configured.

## Supported AI Providers

### 1. OpenAI (Recommended)
Add to your server `.env` file:
```env
OPENAI_API_KEY=your_openai_api_key_here
OPENAI_MODEL=gpt-3.5-turbo
```

### 2. Google AI
Add to your server `.env` file:
```env
GOOGLE_API_KEY=your_google_api_key_here
GOOGLE_MODEL=models/text-bison-001
```

### 3. GROQ
Add to your server `.env` file:
```env
GROQ_API_KEY=your_groq_api_key_here
GROQ_API_URL=https://api.groq.ai/v1/models/groq-1/infer
```

## Question Complexity Scaling

The system automatically adjusts question complexity based on:

- **Interview Duration**: 
  - 15 min: Basic questions
  - 30 min: Moderate questions  
  - 45 min: Advanced questions
  - 60 min: Comprehensive questions

- **Experience Level**:
  - Entry: Basic complexity
  - Mid: Moderate complexity
  - Senior/Executive: Advanced complexity

- **Interview Type**:
  - Technical: Coding, system design, problem-solving
  - HR: Behavioral, situational, soft skills
  - Leadership: Team management, strategic thinking
  - UPSC: Civil services, governance, policy-making

## Current Status

✅ **Layout Fixed**: Interview setup tabs are properly spaced and organized
✅ **AI Integration**: Backend properly handles interview configuration
✅ **Question Complexity**: Questions scale with duration and experience level
✅ **Fallback System**: Uses curated templates when AI is unavailable

## Next Steps

1. Configure at least one AI provider API key in the server `.env` file
2. Restart the server to enable AI-generated questions
3. Test with different interview configurations to see complexity scaling

The system will automatically use AI-generated questions when API keys are configured, providing more personalized and challenging questions based on the selected interview parameters.
