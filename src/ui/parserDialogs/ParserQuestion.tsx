import { answerDirection, answerQuestion, answerSheet, question } from '../../monsters/parseSession.js';
import { startOver } from '../uiState.js';
import { ColumnMappingDialog } from './ColumnMappingDialog.js';
import { DateFormatDialog } from './DateFormatDialog.js';
import { DirectionDialog } from './DirectionDialog.js';
import { SheetChoiceDialog } from './SheetChoiceDialog.js';
import { SignChoiceDialog } from './SignChoiceDialog.js';

/**
 * Shows whichever question the parser is waiting on. Each answer is merged into
 * the parse options and the parse runs again; cancelling forgets the statement.
 */
export function ParserQuestion() {
  const q = question.value;
  return (
    <>
      <p class="muted" role="status">
        Waiting for your answer…
      </p>
      {q?.kind === 'NeedsColumnMapping' && (
        <ColumnMappingDialog
          question={q}
          onSubmit={(columnMap) => answerQuestion({ columnMap })}
          onCancel={startOver}
        />
      )}
      {q?.kind === 'NeedsDateFormatChoice' && (
        <DateFormatDialog
          question={q}
          onSubmit={(dateFormat) => answerQuestion({ dateFormat })}
          onCancel={startOver}
        />
      )}
      {q?.kind === 'NeedsSignChoice' && (
        <SignChoiceDialog
          question={q}
          onSubmit={(amountSign) => answerQuestion({ amountSign })}
          onCancel={startOver}
        />
      )}
      {q?.kind === 'NeedsDirectionChoice' && (
        <DirectionDialog question={q} onSubmit={answerDirection} onCancel={startOver} />
      )}
      {q?.kind === 'NeedsSheetChoice' && (
        <SheetChoiceDialog question={q} onSubmit={answerSheet} onCancel={startOver} />
      )}
    </>
  );
}
