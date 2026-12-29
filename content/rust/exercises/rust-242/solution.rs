use std::cell::RefCell;
use std::rc::{Rc, Weak};

struct Vagon {
    numero: i32,
    atras: RefCell<Option<Rc<Vagon>>>,
    adelante: RefCell<Weak<Vagon>>,
}

fn desenganchar(vagon: &Rc<Vagon>) {
    let vecino_atras = vagon.atras.take();
    let vecino_adelante = vagon.adelante.take();
    if let Some(v) = &vecino_atras {
        *v.adelante.borrow_mut() = vecino_adelante.clone();
    }
    if let Some(v) = vecino_adelante.upgrade() {
        *v.atras.borrow_mut() = vecino_atras;
    }
}

// Ya están hechas: arman un tren y lo recorren en los dos sentidos. Las usan las pruebas.
// Frenan en 20 vagones, por si el tren quedó en círculo.
fn tren(numeros: &[i32]) -> Vec<Rc<Vagon>> {
    let mut vagones: Vec<Rc<Vagon>> = Vec::new();
    for i in 0..numeros.len() {
        let nuevo = Rc::new(Vagon {
            numero: numeros[i],
            atras: RefCell::new(None),
            adelante: RefCell::new(Weak::new()),
        });
        if i > 0 {
            *vagones[i - 1].atras.borrow_mut() = Some(Rc::clone(&nuevo));
            *nuevo.adelante.borrow_mut() = Rc::downgrade(&vagones[i - 1]);
        }
        vagones.push(nuevo);
    }
    vagones
}

fn hacia_atras(vagon: &Rc<Vagon>) -> Vec<i32> {
    let mut numeros = vec![vagon.numero];
    let mut actual = vagon.atras.borrow().clone();
    while let Some(v) = actual {
        if numeros.len() == 20 {
            break;
        }
        numeros.push(v.numero);
        actual = v.atras.borrow().clone();
    }
    numeros
}

fn hacia_adelante(vagon: &Rc<Vagon>) -> Vec<i32> {
    let mut numeros = vec![vagon.numero];
    let mut actual = vagon.adelante.borrow().upgrade();
    while let Some(v) = actual {
        if numeros.len() == 20 {
            break;
        }
        numeros.push(v.numero);
        actual = v.adelante.borrow().upgrade();
    }
    numeros
}