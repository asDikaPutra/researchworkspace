import { Injectable } from "@nestjs/common";
import { Ajv2020 } from "ajv/dist/2020.js";
import messageSchema from "@risetku/contracts/worker/extraction-v1.schema.json" with { type: "json" };
import receiptSchema from "@risetku/contracts/worker/validation-v1.schema.json" with { type: "json" };

const ajv = new Ajv2020({ strict: true, ownProperties: true, messages: false });
const isMessage = ajv.compile(messageSchema);
const isReceipt = ajv.compile<{ jobId: string }>(receiptSchema);

@Injectable()
export class ExtractionContract {
  // Only pass an ID obtained from the trusted jobs module, never an upload body.
  serialize(jobId: string): string {
    const message = { schemaVersion: 1, jobId };
    if (!isMessage(message)) throw new Error("invalid_extraction_message");
    return JSON.stringify(message);
  }

  // Validation does not acknowledge a queue delivery or authorize job completion.
  verifyReceipt(expectedJobId: string, receipt: unknown): void {
    if (!isReceipt(receipt) || receipt.jobId !== expectedJobId) {
      throw new Error("invalid_worker_receipt");
    }
  }
}
