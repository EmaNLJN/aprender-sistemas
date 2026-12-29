struct Maquina {
    pantalla: Vec<char>,
    timbres: bool,
}

fn atender(maquina: &mut Maquina, orden: &str, letra: char) -> &'static str {
    match orden {
        "apagar timbres" => {
            maquina.timbres = false;
            "sigue"
        }
        "prender timbres" => {
            maquina.timbres = true;
            "sigue"
        }
        "mostrar" => {
            maquina.pantalla.push(letra);
            "sigue"
        }
        "dormir" => {
            if maquina.timbres {
                "duerme"
            } else {
                "se cierra"
            }
        }
        _ => "se cierra",
    }
}

// Ya está hecha: una máquina recién prendida, con los timbres habilitados. La usan las pruebas.
fn prender() -> Maquina {
    Maquina { pantalla: vec![], timbres: true }
}