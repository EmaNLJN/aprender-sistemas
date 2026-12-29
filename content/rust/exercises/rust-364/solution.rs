enum Jugada {
    Piedra,
    Papel,
    Tijera,
}

fn gana(mia: Jugada, suya: Jugada) -> bool {
    match (mia, suya) {
        (Jugada::Papel, Jugada::Piedra)
        | (Jugada::Tijera, Jugada::Papel)
        | (Jugada::Piedra, Jugada::Tijera) => true,
        _ => false,
    }
}