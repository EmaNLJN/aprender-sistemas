enum Dia {
    Habil,
    Sabado,
    Domingo,
    Feriado,
}

fn horario(dia: Dia) -> &'static str {
    match dia {
        Dia::Habil => "9 a 18",
        Dia::Sabado => "9 a 13",
        Dia::Domingo | Dia::Feriado => "cerrado",
    }
}