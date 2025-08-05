import 'dotenv/config';
import { WikiAgent } from './agents/wikiAgent';
import { AgentResponse } from './types/types';

async function main() {
  if (!process.env.GEMINI_API_KEY) {
    console.error('GEMINI_API_KEY environment variable is required');
    process.exit(1);
  }

  const agent = new WikiAgent(process.env.GEMINI_API_KEY);
  const query = process.argv[2] || 'Getting started with Ambisius';

  try {
    const response: AgentResponse = await agent.query(query, 'markdown');
    console.log('Answer:');
    console.log(response.answer);
    response.sources.forEach(source => {
      console.log(`- ${source.title}: ${source.url}`);
    });
  } catch (error: any) {
    console.error('An error occurred:', error.message);
  }
}

main();