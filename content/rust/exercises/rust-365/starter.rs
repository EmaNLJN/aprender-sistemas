enum Dia {
    Habil,
    Sabado,
    Domingo,
    Feriado,
}

fn horario(dia: Dia) -> &'static str {
    match dia {
        Dia::Sabado => "9 a 13",
        Dia::Domingo => "cerrado",
        _ => "9 a 18",
    }
}