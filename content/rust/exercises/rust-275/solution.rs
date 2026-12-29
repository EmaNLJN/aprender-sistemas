fn cuantas_copiar(programa: &mut Programa, limite: u32) -> Option<u32> {
    let cuantas = mirar(programa);
    if cuantas > limite {
        return None;
    }
    Some(cuantas)
}

struct Programa {
    valores: Vec<u32>,
}

// Ya está hecha: va a la memoria del programa y mira cuántas letras pide.
// Si el programa cambia el número mientras tanto, la próxima vez da otro.
fn mirar(programa: &mut Programa) -> u32 {
    if programa.valores.len() > 1 {
        return programa.valores.remove(0);
    }
    programa.valores[0]
}