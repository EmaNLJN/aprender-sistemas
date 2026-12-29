enum Jugada {
    Piedra,
    Papel,
    Tijera,
}

fn gesto(jugada: Jugada) -> &'static str {
    match jugada {
        Jugada::Piedra => "puño",
        Jugada::Papel => "palma",
        Jugada::Tijera => "dos dedos",
    }
}