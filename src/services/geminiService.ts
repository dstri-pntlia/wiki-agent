import { GoogleGenerativeAI } from '@google/generative-ai';
import { logger } from '../utils/logger';
import type { WikiPage } from '../types/types';

export class GeminiService {
  private genAI: GoogleGenerativeAI;
  private model: any;

  constructor(apiKey: string) {
    this.genAI = new GoogleGenerativeAI(apiKey);
    this.model = this.genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });
  }

    public async generateResponse(
      query: string,
      context: WikiPage[],
      format: 'markdown' | 'json' = 'markdown'
    ): Promise<string> {
      try {
        const contextText = context.map(page =>
          `Source: ${page.title} (${page.url})\nContent: ${page.content.substring(0, 7000)}...`
        ).join('\n\n');

        const prompt = `
        Kamu adalah asisten AI yang hanya boleh menggunakan informasi dari Ambisius Wiki untuk menjawab pertanyaan pengguna.

        Pertanyaan pengguna:
        "${query}"

        Berikut ini adalah informasi yang ditemukan dari wiki:
        ${contextText}

        **Petunjuk penting:**

        1. Jika pertanyaan mengandung kata "laporan", susun jawaban dalam bentuk **laporan naratif** yang menjelaskan sejarah secara terstruktur dan menyeluruh. Jangan gunakan format poin atau bullet list.
        2. Jika pertanyaan mengandung kata seperti "perbedaan", "bandingkan", atau "perbandingan", buatkan **tabel markdown** berisi perbandingan antar entitas yang disebutkan.
        3. Jangan menyertakan informasi dari halaman yang **tidak relevan dengan nama entitas yang secara eksplisit disebut dalam pertanyaan pengguna**.
        4. Jika tidak ada informasi tentang suatu entitas, sebutkan dengan jelas: "Informasi tentang [nama] tidak ditemukan dalam Wiki".
        5. Jawaban harus dalam format **${format}**, dalam **Bahasa Indonesia**, dan seterstruktur mungkin.


        Buatlah jawaban yang rapi, fokus, dan benar-benar berdasarkan isi wiki saja. Jangan mengarang atau menambahkan informasi yang tidak tersedia.
        `;

        const result = await this.model.generateContent(prompt);
        const response = await result.response;
        const text = response.text();

        return text;
      } catch (error) {
        logger.error(`Error generating response with Gemini: ${error}`);
        throw new Error('Failed to generate AI response');
      }
    }

      public async extractFollowUpQuery(
      userQuery: string,
      context: WikiPage[]
    ): Promise<string | null> {
      const contextText = context.map(p => `${p.title}: ${p.content.substring(0, 1000)}`).join('\n');

      const prompt = `
      Kamu adalah asisten AI yang bertugas membantu mengambil informasi lanjutan dari pertanyaan pengguna.

      Pertanyaan pengguna: "${userQuery}"

      Berikut ringkasan informasi awal yang ditemukan:
      ${contextText}

      Jika menurutmu perlu dilakukan pencarian tambahan untuk melengkapi jawaban pengguna (misalnya karena ada entitas atau topik penting yang belum dijelaskan secara lengkap), kembalikan satu kalimat query pencarian lanjutan yang relevan.

      Jika semua informasi sudah cukup, kembalikan hanya teks: "NONE".
      `;

      try {
        const result = await this.model.generateContent(prompt);
        const text = (await result.response).text().trim();
        return text === 'NONE' ? null : text;
      } catch (error) {
        logger.error(`Failed to extract follow-up query: ${error}`);
        return null;
      }
    }

}