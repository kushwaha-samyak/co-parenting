// Package email provides provider-independent transactional email delivery.
package email

import "context"

type State string

const (
	Accepted State = "accepted"
	Failed   State = "failed"
	Unknown  State = "unknown"
)

type Message struct{ Key, From, To, Subject, Text, HTML string }
type Receipt struct {
	State    State
	ID, Code string
}

// Sender reports provider acceptance, never inbox delivery. Ambiguous sends must not be blindly repeated.
type Sender interface {
	Send(context.Context, Message) Receipt
}
