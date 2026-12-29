struct Eslabon {
    valor: i32,
    siguiente: Option<Box<Eslabon>>,
}

type Cadena = Option<Box<Eslabon>>;

fn enganchar(cadena: Cadena, numero: i32) -> Cadena {
    Some(Box::new(Eslabon { valor: numero, siguiente: cadena }))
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