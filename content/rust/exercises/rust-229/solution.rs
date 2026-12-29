struct Eslabon {
    valor: i32,
    siguiente: Option<Box<Eslabon>>,
}

type Cadena = Option<Box<Eslabon>>;

fn esta_en_la_cadena(cadena: &Cadena, numero: i32) -> bool {
    let mut actual = cadena;
    while let Some(eslabon) = actual {
        if eslabon.valor == numero {
            return true;
        }
        actual = &eslabon.siguiente;
    }
    false
}

// Ya está hecha: arma una cadena con esos números. La usan las pruebas.
fn armar(numeros: &[i32]) -> Cadena {
    let mut cadena = None;
    for i in (0..numeros.len()).rev() {
        cadena = Some(Box::new(Eslabon { valor: numeros[i], siguiente: cadena }));
    }
    cadena
}