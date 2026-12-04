import { ChatOpenRouter } from "@langchain/openrouter";
import dotenv from 'dotenv'
import path from "node:path";

dotenv.config({ path: path.resolve(__dirname, "../../.env") });

export { ChatOpenRouter };

export interface CreateChatModelOptions {
  temperature?: number;
  maxTokens?: number;
}

const createChatModel = (
  modelName: string,
  config?: CreateChatModelOptions,
) => {
  const model = new ChatOpenRouter(modelName, config);
  return model;
};

const generateResponse = async (question: string) => {
  try {
    const model = createChatModel("deepseek/deepseek-v4.1-flash-1017");
    const response = await model.invoke(question);
    console.log(response.content);
  } catch (error: any) {
    console.log("Internal server error, unable to generate response", error);
  }
};

generateResponse("Is Arunanchal pradesh part of india and what is capital of it?");
