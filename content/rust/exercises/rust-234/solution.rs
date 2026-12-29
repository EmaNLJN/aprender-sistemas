struct Nodo {
    valor: i32,
    izquierda: Arbol,
    derecha: Arbol,
}

type Arbol = Option<Box<Nodo>>;

fn insertar(arbol: Arbol, numero: i32) -> Arbol {
    if let Some(mut raiz) = arbol {
        if numero < raiz.valor {
            raiz.izquierda = insertar(raiz.izquierda.take(), numero);
        } else if numero > raiz.valor {
            raiz.derecha = insertar(raiz.derecha.take(), numero);
        }
        return Some(raiz);
    }
    hoja(numero)
}

// Ya están hechas: arman árboles a mano. Las usan las pruebas.
fn nodo(valor: i32, izquierda: Arbol, derecha: Arbol) -> Arbol {
    Some(Box::new(Nodo { valor, izquierda, derecha }))
}

fn hoja(valor: i32) -> Arbol {
    nodo(valor, None, None)
}

// Ya está hecha: muestra la forma del árbol. 5(2,-) es un 5 con un 2 a la izquierda y nadie a la derecha.
fn forma(arbol: &Arbol) -> String {
    if let Some(raiz) = arbol {
        if raiz.izquierda.is_none() && raiz.derecha.is_none() {
            return format!("{}", raiz.valor);
        }
        return format!("{}({},{})", raiz.valor, forma(&raiz.izquierda), forma(&raiz.derecha));
    }
    String::from("-")
}