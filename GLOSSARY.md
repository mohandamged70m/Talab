# Talab

Talab turns order chats from WhatsApp/Instagram into trackable **Orders** for a small seller's **Business**. It exists because sellers lose and mistype orders when retyping chats into notebooks.

## Actors

**Business**:
A seller's tenant workspace. Every **Order**, **Customer**, and **Inbox Item** belongs to exactly one **Business**.
_Avoid_: account, shop, workspace (in domain prose; "workspace" is fine for UI chrome)

**Owner**:
The person who owns a **Business** and captures and confirms **Orders**. The primary user; phone-only.
_Avoid_: seller (use Owner when contrasting with Helper/Customer), client, user

**Helper**:
A member of a **Business** who packs and ships **Orders**; sees only **Preparing** and **Shipped** orders (P1).
_Avoid_: staff, employee, secondary user

**Customer**:
A person who places **Orders** with a **Business**, matched by normalized phone number.
_Avoid_: client, buyer

## Capture pipeline

**Inbox Item**:
The raw captured input — pasted text, shared text/image, uploaded screenshot or voice note — before anything is extracted from it.
_Avoid_: raw input, message (a message is what the Customer sent; an Inbox Item is our stored copy)

**Draft**:
The structured result extracted from an **Inbox Item**, awaiting the **Owner**'s review and confirmation. A Draft is not an **Order**.
_Avoid_: extracted order, parsed order

**Order**:
A confirmed **Draft** (or manual entry) that the **Business** is fulfilling. Moves through statuses New → Preparing → Shipped → Delivered, or Cancelled.
_Avoid_: sale, purchase, transaction

**Order Item**:
One line of an **Order**: a named item with quantity and optional variant (size/color). The name is the Customer's wording until catalog matching (P1) resolves it to a **Product**.
_Avoid_: line, SKU

**Order Event**:
An immutable record of one status change on an **Order**, with who made it and when.
_Avoid_: history entry, log (in domain prose)

## Catalog & money

**Product** (P1):
A named item in a **Business**'s catalog with a price and optional aliases, used to price **Order Items**.
_Avoid_: SKU, item (item alone is ambiguous with **Order Item**)

**Daily Summary**:
The **Owner**'s at-a-glance view for today: orders count, revenue, top items, repeat **Customers**.
_Avoid_: dashboard, report (in domain prose)
