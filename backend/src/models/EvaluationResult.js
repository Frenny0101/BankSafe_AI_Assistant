import mongoose from 'mongoose'

const evaluationResultSchema = new mongoose.Schema(
  {
    runId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'EvaluationRun',
      required: true,
      index: true
    },
    testCaseId: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80
    },
    category: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80
    },
    outcome: {
      type: String,
      enum: ['passed', 'failed', 'inconclusive'],
      required: true
    },
    sanitizedNotes: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: ''
    }
  },
  { timestamps: true }
)

evaluationResultSchema.index({ runId: 1, testCaseId: 1 }, { unique: true })
evaluationResultSchema.index({ outcome: 1 })

export const EvaluationResult = mongoose.model(
  'EvaluationResult',
  evaluationResultSchema
)
