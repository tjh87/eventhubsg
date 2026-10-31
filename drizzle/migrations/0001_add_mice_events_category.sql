ALTER TABLE public.mice_events ADD COLUMN category text;

UPDATE public.mice_events SET category = CASE
  WHEN (title || ' ' || coalesce(description, '')) ~* '\m(ai|a\.i\.|llms?|gpt|genai|generative|machine learning|ml|deep learning|agents?|agentic|robotics?|data science|neural|openai|anthropic|rag)\M' THEN 'AI'
  WHEN (title || ' ' || coalesce(description, '')) ~* '\m(fintech|finance|venture|vc|investors?|investing|angel|trading|crypto|web3|blockchain|defi|bitcoin|ethereum|payments?|banking|wealth)\M' THEN 'Finance'
  WHEN (title || ' ' || coalesce(description, '')) ~* '\m(tech|software|developers?|devs?|engineering|engineers?|devops|cloud|startups?|founders?|product|design|ux|cyber|security|hackathon|coding|code|saas|api|open source|kubernetes|aws|python|javascript)\M' THEN 'Tech'
  ELSE NULL
END;

COMMENT ON COLUMN public.mice_events.category IS 'Keyword-classified audience category (AI/Tech/Finance) or null for other industries';
