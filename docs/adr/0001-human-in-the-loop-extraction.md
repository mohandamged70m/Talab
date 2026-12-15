# Human-in-the-loop AI extraction

The Extractor produces a **Draft**, never an **Order**: an Order exists only when the Owner confirms an edited Draft (or enters one manually). We chose this over auto-creating Orders from AI output because misread Egyptian-Arabic addresses/quantities are the product's top risk (PRD §4.6), and a wrong auto-Order silently shipped is worse than a two-tap confirmation — at the cost of one extra tap per order, which the <15s capture budget absorbs.
