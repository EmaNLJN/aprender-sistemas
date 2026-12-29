struct Eslabon {
    valor: i32,
    siguiente: Option<Box<Eslabon>>,
}

type Cadena = Option<Box<Eslabon>>;

fn insertar_en_orden(cadena: Cadena, numero: i32) -> Cadena {
    if let Some(mut eslabon) = cadena {
        if numero <= eslabon.valor {
            return Some(Box::new(Eslabon { valor: numero, siguiente: Some(eslabon) }));
        }
        eslabon.siguiente = insertar_en_orden(eslabon.siguiente.take(), numero);
        return Some(eslabon);
    }
    Some(Box::new(Eslabon { valor: numero, siguiente: None }))
}

// Ya está hecha: arma una cadena con esos números. La usan las pruebas.
fn armar(numeros: &[i32]) -> Cadena {
    let mut cadena = None;
    for i in (0..numeros.len()).rev() {
        cadena = Some(Box::new(Eslabon { valor: numeros[i], siguiente: cadena }));
    }
    cadena
}

// Ya está hecha: muestra la cadena como una lista. La usan las pruebas.
fn valores(cadena: &Cadena) -> Vec<i32> {
    let mut lista = Vec::new();
    let mut actual = cadena;
    while let Some(eslabon) = actual {
        lista.push(eslabon.valor);
        actual = &eslabon.siguiente;
    }
    lista
}