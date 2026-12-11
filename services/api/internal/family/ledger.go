package family

type ledger int

const (
	ledgerNone ledger = iota
	ledgerMessage
	ledgerDocument
	ledgerCalendar
)

func (s *Store) findMessage(family, actor, key string) *entry {
	for i := range s.data.Entries {
		if e := &s.data.Entries[i]; e.Family == family && e.Key == actor+":"+key {
			return e
		}
	}
	return nil
}

func (s *Store) findDocumentCommand(family, actor, key string) *documentCommand {
	for i := range s.data.Commands {
		if c := &s.data.Commands[i]; c.Family == family && c.Actor == actor && c.Key == key {
			return c
		}
	}
	return nil
}

func (s *Store) findCalendarCommand(family, actor, key string) *calendarCommand {
	for i := range s.data.CalendarCommands {
		if c := &s.data.CalendarCommands[i]; c.Family == family && c.Actor == actor && c.Key == key {
			return c
		}
	}
	return nil
}

// keyOwner names the ledger that owns an actor's command key; a swap also writes a message under its key, so calendar outranks message.
func (s *Store) keyOwner(family, actor, key string) ledger {
	switch {
	case s.findCalendarCommand(family, actor, key) != nil:
		return ledgerCalendar
	case s.findDocumentCommand(family, actor, key) != nil:
		return ledgerDocument
	case s.findMessage(family, actor, key) != nil:
		return ledgerMessage
	}
	return ledgerNone
}

// spentElsewhere reports a key reused for a different kind of command, which can never replay.
func (s *Store) spentElsewhere(family, actor, key string, home ledger) bool {
	owner := s.keyOwner(family, actor, key)
	return owner != ledgerNone && owner != home
}
