struct Maquina {
    pantalla: Vec<char>,
    timbres: bool,
}

fn atender(maquina: &mut Maquina, orden: &str, letra: char) -> &'static str {
    todo!("un caso por orden")
}

// Ya está hecha: una máquina recién prendida, con los timbres habilitados. La usan las pruebas.
fn prender() -> Maquina {
    Maquina { pantalla: vec![], timbres: true }
}