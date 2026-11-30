# 20 · Brief: the prototype that presents itself

The request: the owner of this project will not be in the room to present NAADI or explain how to use it. Ideate and build features that let the prototype sell itself, automatically:
- the before and after, in numbers
- the product being used on screen, as a story, like a film rather than text
- high-end visuals and smooth motion

Take inspiration from KarKhana AI, whose prototype "demonstrates itself". Also make the README less text-heavy, with a few good images (the digital twin and its breakdown).

## What KarKhana does, and what NAADI takes

KarKhana has:
- an autoplay film that drives the real app with a cursor, chapter cards and captions (`/?autoplay=1`)
- tours per persona
- a `/story` page with one month with and without the product
- a kiosk mode that alternates the andon board with the film

NAADI already has *Watch it run* (a captioned tour of the real app). This brief turns it into a film with a beginning, chapters and an ending that shows the difference in numbers.

## The prompt

> **Turn *Watch it run* into *The film*: NAADI presenting itself, start to finish, with no one in the room.**
>
> - **Cinema framing.** Letterbox bars, subtitles centred on ink, a thin progress line across the top. The real app plays between the bars: every page, click and number is live.
> - **Chapters.** A full-screen title card before each act, in the design system's type on ink, held for about two seconds:
>   1. *The shed*: the floor and its cards
>   2. *The warning*: replay and vibration
>   3. *The evidence*: the spectrum and the waterfall
>   4. *The decision*: the agents and the owner's gate
>   5. *The repair*: the 3D bench
>   6. *Beyond one shed*: the cluster and a paired phone
> - **An opening card**: whose shed this is, what is about to go wrong and when, from the model.
> - **The ending: before and after.** A full-screen split, *Without NAADI* against *With NAADI*, numbers counting up from the model:
>   - what the breakdown costs against the planned repair
>   - hours of output lost
>   - how many days of warning
>   - who decides
>   - what is saved, and the same across the 24 synthetic sheds of the cluster
>
>   Then *Watch again* and *Explore it yourself*. In a healthy fortnight the ending says NAADI stayed quiet.
> - **Ways in:** the landing page's *Watch the film*, `/?film=1` (and the older `/?tour=1`), and `&loop=1` for a kiosk that replays itself.
> - **Behaviour:** any key or click hands control back, except in a kiosk loop. Reduced motion: cuts instead of glides. Never approves anything. Every figure is from the model and labelled synthetic.
> - **README:** a short visual strip near the top, with three images: the twin in x-ray and exploded, the repair bench laid out, and the envelope waterfall. No new walls of text.
